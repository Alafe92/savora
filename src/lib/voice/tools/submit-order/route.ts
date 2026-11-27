import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { initializePaystackTransaction } from "@/lib/payments/paystack";
import { sendOrderNotifications } from "@/lib/notifications";
import { createVoiceToolHandler } from "@/lib/voice/tool-handler";
import {
  SubmitOrderInputSchema,
  SubmitOrderOutputSchema,
  formatNaira,
} from "@/lib/voice/tool-schemas";

const NIGERIA_VAT_RATE = 0.075;

function generateOrderCode(): string {
  return `SV-${crypto.randomInt(1000, 9999)}`;
}

export const POST = createVoiceToolHandler(
  SubmitOrderInputSchema,
  async (input) => {
    // 1. Fetch authoritative menu items & modifiers from PostgreSQL
    const itemIds = [...new Set(input.items.map((i) => i.menuItemId))];
    const modifierIds = [
      ...new Set(input.items.flatMap((i) => i.selectedModifierIds)),
    ];

    const [menuItems, modifiers, deliveryZone] = await Promise.all([
      prisma.menuItem.findMany({
        where: { id: { in: itemIds }, isAvailable: true },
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

    const menuMap = new Map(menuItems.map((m) => [m.id, m]));
    const modMap = new Map(modifiers.map((m) => [m.id, m]));

    if (input.fulfillmentType === "DELIVERY" && !deliveryZone) {
      throw new Error(
        "Selected Lagos delivery zone is invalid or currently unavailable."
      );
    }

    // 2. Recalculate every kobo server-side
    let subtotalKobo = 0;
    const verifiedLines = input.items.map((line) => {
      const dish = menuMap.get(line.menuItemId);
      if (!dish) {
        throw new Error(
          `Menu item ${line.menuItemId} is unavailable or out of stock.`
        );
      }

      let modifiersDeltaKobo = 0;
      const resolvedModifiers = line.selectedModifierIds.map((modId) => {
        const mod = modMap.get(modId);
        if (!mod) {
          throw new Error(`Modifier option ${modId} is unavailable.`);
        }
        modifiersDeltaKobo += mod.priceDeltaKobo;
        return { id: mod.id, name: mod.name, priceDeltaKobo: mod.priceDeltaKobo };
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

    const deliveryFeeKobo = deliveryZone?.deliveryFeeKobo ?? 0;
    const vatKobo = Math.round(subtotalKobo * NIGERIA_VAT_RATE);
    const totalKobo = subtotalKobo + deliveryFeeKobo + vatKobo;
    const orderCode = generateOrderCode();

    // 3. Persist Order + OrderItems atomically
    const order = await prisma.order.create({
      data: {
        orderCode,
        channel: "VOICE_AI",
        fulfillmentType: input.fulfillmentType,
        status: "PENDING",
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        deliveryZoneId: deliveryZone?.id ?? null,
        deliveryAddress: input.deliveryAddress ?? null,
        scheduledFor: input.scheduledTime,
        subtotalKobo,
        deliveryFeeKobo,
        vatKobo,
        totalKobo,
        paymentMethod: input.paymentMethod,
        paymentStatus: "UNPAID",
        specialInstructions: input.specialInstructions ?? null,
        items: { create: verifiedLines },
      },
    });

    // 4. Optional Paystack online checkout link
    let paymentUrl: string | null = null;
    if (input.paymentMethod === "PAYSTACK_ONLINE") {
      const tx = await initializePaystackTransaction({
        orderCode: order.orderCode,
        amountKobo: totalKobo,
        customerPhone: input.customerPhone,
      });
      paymentUrl = tx.authorizationUrl;
      await prisma.order.update({
        where: { id: order.id },
        data: { paystackRef: tx.reference },
      });
    }

    // 5. Fire non-blocking SMS/WhatsApp/Kitchen alert
    void sendOrderNotifications(order.id);

    return SubmitOrderOutputSchema.parse({
      ok: true,
      orderCode: order.orderCode,
      status: order.status,
      fulfillmentType: input.fulfillmentType,
      subtotalKobo,
      deliveryFeeKobo,
      vatKobo,
      totalKobo,
      displayTotal: formatNaira(totalKobo),
      paymentMethod: input.paymentMethod,
      paymentUrl,
      trackingPath: `/track/${order.orderCode}`,
    });
  }
);