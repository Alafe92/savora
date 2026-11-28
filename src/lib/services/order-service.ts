import crypto from "node:crypto";
import { OrderStatus, Prisma } from "@prisma/client";
import { brandConfig } from "@/config/brand";
import { prisma } from "@/lib/prisma";
import { initializePaystackTransaction } from "@/lib/payments/paystack";
import { initializeStripeCheckout } from "@/lib/payments/stripe";
import { sendOrderNotifications } from "@/lib/notifications";
import { measureSpan } from "@/lib/telemetry";
import { formatNaira } from "@/lib/utils";
import type { CreateOrderInput, QuoteOrderInput } from "@/lib/validators/commerce";

const PROMO_CODES: Record<string, { discountPercent: number; maxDiscountKobo: number; label: string }> = {
  SAVORA10: { discountPercent: 10, maxDiscountKobo: 500000, label: "10% Savora Welcome" },
  LEKKI5: { discountPercent: 5, maxDiscountKobo: 300000, label: "5% Lekki Neighbor" },
};

export interface VerifiedOrderLine {
  menuItemId: string;
  itemNameSnapshot: string;
  quantity: number;
  unitPriceKobo: number;
  lineTotalKobo: number;
  modifiersJson: Array<{
    id: string;
    name: string;
    priceDeltaKobo: number;
  }>;
  specialNote: string | null;
}

export interface CalculatedOrderQuote {
  lines: VerifiedOrderLine[];
  subtotalKobo: number;
  discountKobo: number;
  appliedPromoCode: string | null;
  deliveryFeeKobo: number;
  vatKobo: number;
  totalKobo: number;
  deliveryZone: {
    id: string;
    zoneName: string;
    estimatedMins: number;
    deliveryFeeKobo: number;
  } | null;
}

export class CommerceValidationError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number = 400) {
    super(message);
    this.name = "CommerceValidationError";
    this.statusCode = statusCode;
  }
}

export async function calculateOrderQuote(
  input: QuoteOrderInput
): Promise<CalculatedOrderQuote> {
  return measureSpan(
    "order.quote",
    {
      "order.fulfillment_type": input.fulfillmentType,
      "order.item_count": input.items.length,
    },
    async () => calculateOrderQuoteImpl(input)
  );
}

async function calculateOrderQuoteImpl(
  input: QuoteOrderInput
): Promise<CalculatedOrderQuote> {
  const itemIds = [...new Set(input.items.map((item) => item.menuItemId))];
  const modifierIds = [
    ...new Set(input.items.flatMap((item) => item.selectedModifierIds)),
  ];

  const [menuItems, modifiers, deliveryZone] = await Promise.all([
    prisma.menuItem.findMany({
      where: { id: { in: itemIds }, isAvailable: true },
      include: {
        modifierGroups: {
          include: {
            options: {
              where: { isAvailable: true },
              select: { id: true },
            },
          },
        },
      },
    }),
    modifierIds.length > 0
      ? prisma.modifierOption.findMany({
          where: { id: { in: modifierIds }, isAvailable: true },
        })
      : Promise.resolve([]),
    input.fulfillmentType === "DELIVERY" && input.deliveryZoneId
      ? prisma.deliveryZone.findFirst({
          where: { id: input.deliveryZoneId, isActive: true },
        })
      : Promise.resolve(null),
  ]);

  if (input.fulfillmentType === "DELIVERY" && input.deliveryZoneId && !deliveryZone) {
    throw new CommerceValidationError(
      "Selected Lagos delivery zone is invalid or currently unavailable.",
      400
    );
  }

  const menuMap = new Map(menuItems.map((item) => [item.id, item]));
  const modMap = new Map(modifiers.map((mod) => [mod.id, mod]));

  let subtotalKobo = 0;
  const verifiedLines: VerifiedOrderLine[] = input.items.map((line) => {
    const dish = menuMap.get(line.menuItemId);
    if (!dish) {
      throw new CommerceValidationError(
        `Dish ${line.menuItemId} is currently out of stock or unavailable.`,
        409
      );
    }

    const selectedSet = new Set(line.selectedModifierIds);
    const allowedOptionIds = new Set(
      dish.modifierGroups.flatMap((group) => group.options.map((opt) => opt.id))
    );

    // Enforce required modifier groups & maxSelections server-side
    for (const group of dish.modifierGroups) {
      const groupOptionIds = new Set(group.options.map((opt) => opt.id));
      const chosenInGroup = [...selectedSet].filter((id) => groupOptionIds.has(id));

      if (group.isRequired && chosenInGroup.length === 0 && group.options.length > 0) {
        throw new CommerceValidationError(
          `${dish.name} requires a selection for ${group.name}.`,
          400
        );
      }
      if (chosenInGroup.length > group.maxSelections) {
        throw new CommerceValidationError(
          `${dish.name} allows at most ${group.maxSelections} option(s) for ${group.name}.`,
          400
        );
      }
    }

    let modifiersDeltaKobo = 0;
    const resolvedModifiers = [...selectedSet].map((modId) => {
      if (!allowedOptionIds.has(modId)) {
        throw new CommerceValidationError(
          `Modifier ${modId} is not valid for ${dish.name}.`,
          400
        );
      }
      const mod = modMap.get(modId);
      if (!mod) {
        throw new CommerceValidationError(
          `Modifier option ${modId} is currently out of stock.`,
          409
        );
      }
      modifiersDeltaKobo += mod.priceDeltaKobo;
      return {
        id: mod.id,
        name: mod.name,
        priceDeltaKobo: mod.priceDeltaKobo,
      };
    });

    const unitPriceKobo = dish.basePriceKobo + modifiersDeltaKobo;
    const lineTotalKobo = unitPriceKobo * line.quantity;
    subtotalKobo += lineTotalKobo;

    return {
      menuItemId: dish.id,
      itemNameSnapshot: dish.name,
      quantity: line.quantity,
      unitPriceKobo,
      lineTotalKobo,
      modifiersJson: resolvedModifiers,
      specialNote: line.specialNote ?? null,
    };
  });

  let discountKobo = 0;
  let appliedPromoCode: string | null = null;
  const normalizedPromo = input.promoCode?.trim().toUpperCase();
  if (normalizedPromo) {
    const promo = PROMO_CODES[normalizedPromo];
    if (!promo) {
      throw new CommerceValidationError(
        `Promo code "${normalizedPromo}" is invalid or expired.`,
        400
      );
    }
    discountKobo = Math.min(
      Math.round((subtotalKobo * promo.discountPercent) / 100),
      promo.maxDiscountKobo
    );
    appliedPromoCode = normalizedPromo;
  }

  const discountedSubtotalKobo = Math.max(0, subtotalKobo - discountKobo);
  const deliveryFeeKobo =
    input.fulfillmentType === "DELIVERY" ? deliveryZone?.deliveryFeeKobo ?? 0 : 0;
  const vatKobo = Math.round(discountedSubtotalKobo * brandConfig.currency.vatRate);
  const totalKobo = discountedSubtotalKobo + deliveryFeeKobo + vatKobo;

  return {
    lines: verifiedLines,
    subtotalKobo,
    discountKobo,
    appliedPromoCode,
    deliveryFeeKobo,
    vatKobo,
    totalKobo,
    deliveryZone: deliveryZone
      ? {
          id: deliveryZone.id,
          zoneName: deliveryZone.zoneName,
          estimatedMins: deliveryZone.estimatedMins,
          deliveryFeeKobo: deliveryZone.deliveryFeeKobo,
        }
      : null,
  };
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateOrderCode(): string {
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return `${brandConfig.codes.orderPrefix}-${suffix}`;
}

async function generateUniqueOrderCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateOrderCode();
    const existing = await prisma.order.findUnique({
      where: { orderCode: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  return `${brandConfig.codes.orderPrefix}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function createServerVerifiedOrder(input: CreateOrderInput) {
  return measureSpan(
    "order.create",
    {
      "order.channel": input.channel,
      "order.fulfillment_type": input.fulfillmentType,
      "order.payment_method": input.paymentMethod,
      "order.item_count": input.items.length,
    },
    async () => createServerVerifiedOrderImpl(input)
  );
}

async function createServerVerifiedOrderImpl(input: CreateOrderInput) {
  if (input.fulfillmentType === "DELIVERY" && !input.deliveryZoneId) {
    throw new CommerceValidationError("deliveryZoneId is required for delivery orders.", 400);
  }

  const quote = await calculateOrderQuote({
    fulfillmentType: input.fulfillmentType,
    deliveryZoneId: input.deliveryZoneId ?? null,
    promoCode: input.promoCode ?? null,
    items: input.items,
  });

  if (input.fulfillmentType === "DELIVERY" && !quote.deliveryZone) {
    throw new CommerceValidationError(
      "Selected Lagos delivery zone is invalid or currently unavailable.",
      400
    );
  }

  const orderCode = await generateUniqueOrderCode();

  const order = await prisma.$transaction(async (tx) => {
    return tx.order.create({
      data: {
        orderCode,
        channel: input.channel,
        fulfillmentType: input.fulfillmentType,
        status: "PENDING",
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerEmail: input.customerEmail ? input.customerEmail : null,
        deliveryZoneId: quote.deliveryZone?.id ?? null,
        deliveryAddress: input.fulfillmentType === "DELIVERY" ? input.deliveryAddress ?? null : null,
        scheduledFor: input.scheduledFor,
        subtotalKobo: quote.subtotalKobo,
        deliveryFeeKobo: quote.deliveryFeeKobo,
        vatKobo: quote.vatKobo,
        totalKobo: quote.totalKobo,
        paymentMethod: input.paymentMethod,
        paymentStatus: "UNPAID",
        specialInstructions: input.specialInstructions ?? null,
        voiceSessionId: input.voiceSessionId ?? null,
        items: {
          create: quote.lines.map((line) => ({
            menuItemId: line.menuItemId,
            itemNameSnapshot: line.itemNameSnapshot,
            quantity: line.quantity,
            unitPriceKobo: line.unitPriceKobo,
            lineTotalKobo: line.lineTotalKobo,
            modifiersJson: line.modifiersJson as Prisma.InputJsonValue,
            specialNote: line.specialNote,
          })),
        },
      },
      include: {
        items: true,
        deliveryZone: true,
      },
    });
  });

  let paymentUrl: string | null = null;
  let paymentReference: string | null = null;
  let isPaymentMock = false;

  if (input.paymentMethod === "PAYSTACK_ONLINE") {
    const tx = await initializePaystackTransaction({
      orderCode: order.orderCode,
      amountKobo: order.totalKobo,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
    });
    paymentUrl = tx.authorizationUrl;
    paymentReference = tx.reference;
    isPaymentMock = tx.isMockMode;

    await prisma.order.update({
      where: { id: order.id },
      data: { paystackRef: tx.reference, paymentStatus: "PENDING" },
    });
  } else if (input.paymentMethod === "STRIPE_ONLINE") {
    const stripeTx = await initializeStripeCheckout({
      orderCode: order.orderCode,
      amountKobo: order.totalKobo,
      customerEmail: order.customerEmail,
    });
    paymentUrl = stripeTx.checkoutUrl;
    paymentReference = stripeTx.sessionId;
    isPaymentMock = stripeTx.isMockMode;

    await prisma.order.update({
      where: { id: order.id },
      data: { paystackRef: stripeTx.sessionId, paymentStatus: "PENDING" },
    });
  }

  void sendOrderNotifications(order.id);

  return {
    order,
    quote,
    paymentUrl,
    paymentReference,
    isPaymentMock,
    displayTotal: formatNaira(order.totalKobo),
    trackingPath: `/track/${order.orderCode}`,
  };
}

const STAGE_INDEX_MAP: Record<OrderStatus, number> = {
  PENDING: 0,
  CONFIRMED: 1,
  PREPARING: 1,
  READY: 2,
  OUT_FOR_DELIVERY: 3,
  COMPLETED: 4,
  CANCELLED: -1,
};

export async function getOrderTrackingByCode(orderCode: string) {
  const order = await prisma.order.findUnique({
    where: { orderCode: orderCode.trim().toUpperCase() },
    include: {
      deliveryZone: {
        select: {
          id: true,
          zoneName: true,
          estimatedMins: true,
        },
      },
      items: {
        select: {
          id: true,
          itemNameSnapshot: true,
          quantity: true,
          unitPriceKobo: true,
          lineTotalKobo: true,
          modifiersJson: true,
          specialNote: true,
        },
      },
    },
  });

  if (!order) return null;

  const stageIndex = STAGE_INDEX_MAP[order.status];

  return {
    orderCode: order.orderCode,
    channel: order.channel,
    fulfillmentType: order.fulfillmentType,
    status: order.status,
    stageIndex,
    customerName: order.customerName,
    deliveryZone: order.deliveryZone,
    deliveryAddress: order.deliveryAddress,
    pickupAddress: order.fulfillmentType === "PICKUP" ? brandConfig.flagshipAddress : null,
    scheduledFor: order.scheduledFor,
    subtotalKobo: order.subtotalKobo,
    deliveryFeeKobo: order.deliveryFeeKobo,
    vatKobo: order.vatKobo,
    totalKobo: order.totalKobo,
    displayTotal: formatNaira(order.totalKobo),
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    paystackRef: order.paystackRef,
    specialInstructions: order.specialInstructions,
    items: order.items,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}
