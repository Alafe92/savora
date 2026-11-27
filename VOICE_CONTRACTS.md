1. Shared Zod Input & Output Contracts (src/lib/voice/tool-schemas.ts)


import { z } from "zod";

// ---------------------------------------------------------------------------
// Shared Primitives
// ---------------------------------------------------------------------------

export const FulfillmentTypeSchema = z.enum(["DELIVERY", "PICKUP"]);
export const PaymentMethodSchema = z.enum([
  "PAYSTACK_ONLINE",
  "PAY_ON_DELIVERY",
  "PAY_AT_PICKUP",
]);
export const SeatingPreferenceSchema = z.enum([
  "INDOOR",
  "OUTDOOR_LOUNGE",
  "VIP_PRIVATE",
  "NO_PREFERENCE",
]);
export const UiTargetSchema = z.enum([
  "menu",
  "cart",
  "checkout",
  "reservations",
  "tracker",
  "about",
]);

export const OrderLineInputSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50),
  selectedModifierIds: z.array(z.string().min(1)).default([]),
  specialNote: z.string().max(240).optional(),
});

// ---------------------------------------------------------------------------
// 5 SERVER / WEBHOOK TOOL INPUT SCHEMAS
// ---------------------------------------------------------------------------

export const SearchMenuInputSchema = z.object({
  query: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
  dietaryTag: z.string().trim().max(40).optional(),
});

export const CheckDeliveryZoneInputSchema = z.object({
  locationQuery: z.string().trim().min(2).max(120),
});

export const SubmitOrderInputSchema = z
  .object({
    customerName: z.string().trim().min(2).max(100),
    customerPhone: z
      .string()
      .trim()
      .min(7)
      .max(20)
      .regex(/^[+\d\s()-]+$/, "Invalid phone number format"),
    fulfillmentType: FulfillmentTypeSchema,
    deliveryZoneId: z.string().min(1).optional(),
    deliveryAddress: z.string().trim().min(5).max(250).optional(),
    scheduledTime: z.string().trim().max(64).default("ASAP"),
    paymentMethod: PaymentMethodSchema,
    specialInstructions: z.string().trim().max(300).optional(),
    items: z.array(OrderLineInputSchema).min(1),
  })
  .superRefine((data, ctx) => {
    if (data.fulfillmentType === "DELIVERY") {
      if (!data.deliveryZoneId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["deliveryZoneId"],
          message: "deliveryZoneId is required for DELIVERY orders.",
        });
      }
      if (!data.deliveryAddress) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["deliveryAddress"],
          message: "deliveryAddress is required for DELIVERY orders.",
        });
      }
    }
  });

export const BookTableInputSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z
    .string()
    .trim()
    .min(7)
    .max(20)
    .regex(/^[+\d\s()-]+$/, "Invalid phone number format"),
  partySize: z.number().int().min(1).max(20),
  dateTime: z.string().datetime({ offset: true }),
  seatingPreference: SeatingPreferenceSchema.default("NO_PREFERENCE"),
  specialOccasion: z.string().trim().max(120).optional(),
});

export const CheckOrderStatusInputSchema = z.object({
  orderCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^MJ-[A-Z0-9]{4,8}$/, "Order code must look like MJ-4821"),
});

// ---------------------------------------------------------------------------
// 5 CLIENT / BROWSER UI TOOL INPUT SCHEMAS
// ---------------------------------------------------------------------------

export const AddToCartInputSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50),
  selectedModifierIds: z.array(z.string().min(1)).default([]),
  specialNote: z.string().max(240).optional(),
});

export const UpdateCartItemInputSchema = z.object({
  cartItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50).optional(),
  replaceModifierIds: z.array(z.string().min(1)).optional(),
});

export const RemoveFromCartInputSchema = z.object({
  cartItemId: z.string().min(1),
});

export const GetCartSummaryInputSchema = z.object({});

export const NavigateUiInputSchema = z.object({
  target: UiTargetSchema,
  categorySlug: z.string().trim().max(60).optional(),
  orderCode: z.string().trim().max(20).optional(),
});

// ---------------------------------------------------------------------------
// AUTHORITATIVE OUTPUT CONTRACTS (SPOKEN-SAFE FOR VOICE LLMs)
// ---------------------------------------------------------------------------

export const SearchMenuOutputSchema = z.object({
  ok: z.literal(true),
  currency: z.literal("NGN"),
  items: z.array(
    z.object({
      menuItemId: z.string(),
      name: z.string(),
      category: z.string(),
      description: z.string(),
      basePriceKobo: z.number().int(),
      displayPrice: z.string(),
      spiceLevel: z.string(),
      prepTimeMins: z.number().int(),
      modifierGroups: z.array(
        z.object({
          groupName: z.string(),
          isRequired: z.boolean(),
          maxSelections: z.number().int(),
          options: z.array(
            z.object({
              modifierId: z.string(),
              name: z.string(),
              priceDeltaKobo: z.number().int(),
              displayDelta: z.string(),
            })
          ),
        })
      ),
    })
  ),
});

export const CheckDeliveryZoneOutputSchema = z.object({
  ok: z.literal(true),
  deliverable: z.boolean(),
  matchedQuery: z.string(),
  zone: z
    .object({
      deliveryZoneId: z.string(),
      zoneName: z.string(),
      state: z.string(),
      deliveryFeeKobo: z.number().int(),
      displayDeliveryFee: z.string(),
      estimatedMins: z.number().int(),
    })
    .nullable(),
  fallbackPickup: z.object({
    available: z.literal(true),
    address: z.string(),
    estimatedPrepMins: z.number().int(),
  }),
  guidanceForAgent: z.string(),
});

export const SubmitOrderOutputSchema = z.object({
  ok: z.literal(true),
  orderCode: z.string(),
  status: z.string(),
  fulfillmentType: FulfillmentTypeSchema,
  subtotalKobo: z.number().int(),
  deliveryFeeKobo: z.number().int(),
  vatKobo: z.number().int(),
  totalKobo: z.number().int(),
  displayTotal: z.string(),
  paymentMethod: PaymentMethodSchema,
  paymentUrl: z.string().url().nullable(),
  trackingPath: z.string(),
});

export const BookTableOutputSchema = z.object({
  ok: z.literal(true),
  reservationCode: z.string(),
  customerName: z.string(),
  partySize: z.number().int(),
  dateTime: z.string(),
  seatingPreference: SeatingPreferenceSchema,
  location: z.string(),
});

export const CheckOrderStatusOutputSchema = z.object({
  ok: z.literal(true),
  found: z.boolean(),
  orderCode: z.string(),
  status: z.string().nullable(),
  fulfillmentType: FulfillmentTypeSchema.nullable(),
  displayTotal: z.string().nullable(),
  estimatedReadyText: z.string().nullable(),
});

// Unified Registry & Inferred Types
export const VOICE_TOOL_SCHEMAS = {
  search_menu: SearchMenuInputSchema,
  check_delivery_zone: CheckDeliveryZoneInputSchema,
  submit_order: SubmitOrderInputSchema,
  book_table: BookTableInputSchema,
  check_order_status: CheckOrderStatusInputSchema,
  add_to_cart: AddToCartInputSchema,
  update_cart_item: UpdateCartItemInputSchema,
  remove_from_cart: RemoveFromCartInputSchema,
  get_cart_summary: GetCartSummaryInputSchema,
  navigate_ui: NavigateUiInputSchema,
} as const;

export type VoiceToolName = keyof typeof VOICE_TOOL_SCHEMAS;
export type VoiceToolInput<T extends VoiceToolName> = z.infer<
  (typeof VOICE_TOOL_SCHEMAS)[T]
>;

export function formatNaira(kobo: number): string {
  const naira = Math.round(kobo / 100);
  return `₦${naira.toLocaleString("en-NG")}`;
}


2. Dual-Auth Route Handler Wrapper (src/lib/voice/tool-handler.ts)

This wrapper keeps VOICE_WEBHOOK_SECRET completely off the client while allowing both ElevenLabs server-to-server webhooks (via x-voice-tool-secret) and OpenAI Realtime browser WebRTC sessions (via an HttpOnly HMAC-signed mj_voice_session cookie issued by /api/voice/session) to call the exact same endpoints safely.

import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const VOICE_SESSION_COOKIE = "mj_voice_session";

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Call this inside POST /api/voice/session right after minting an OpenAI
 * ephemeral WebRTC key so browser-proxied tool calls are authorized cleanly.
 */
export function signVoiceSessionCookie(sessionId: string): string {
  const secret = process.env.VOICE_WEBHOOK_SECRET ?? "";
  const expiresAt = Date.now() + 15 * 60 * 1000; // 15 minutes
  const payload = `${sessionId}.${expiresAt}`;
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

function verifyVoiceSessionCookie(token: string | undefined): boolean {
  if (!token) return false;
  const secret = process.env.VOICE_WEBHOOK_SECRET;
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const [sessionId, expiresAtRaw, providedSig] = parts;
  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(`${sessionId}.${expiresAtRaw}`)
    .digest("hex");

  return timingSafeEquals(providedSig, expectedSig);
}

async function authorizeVoiceRequest(req: NextRequest): Promise<boolean> {
  const expectedSecret = process.env.VOICE_WEBHOOK_SECRET;
  if (!expectedSecret) {
    throw new Error("VOICE_WEBHOOK_SECRET is not configured.");
  }

  // Path A: ElevenLabs server-to-server webhook
  const headerSecret = req.headers.get("x-voice-tool-secret");
  if (headerSecret && timingSafeEquals(headerSecret, expectedSecret)) {
    return true;
  }

  // Path B: OpenAI Realtime WebRTC browser proxy with signed HttpOnly cookie
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(VOICE_SESSION_COOKIE)?.value;
  return verifyVoiceSessionCookie(sessionToken);
}

export function createVoiceToolHandler<
  TInput extends z.ZodTypeAny,
  TOutput extends Record<string, unknown>,
>(
  schema: TInput,
  executor: (input: z.infer<TInput>, req: NextRequest) => Promise<TOutput>
) {
  return async function POST(req: NextRequest): Promise<NextResponse> {
    try {
      const authorized = await authorizeVoiceRequest(req);
      if (!authorized) {
        return NextResponse.json(
          { ok: false, error: "Unauthorized voice tool request." },
          { status: 401 }
        );
      }

      const rawBody: unknown = await req.json();
      const parsed = schema.safeParse(rawBody);

      if (!parsed.success) {
        return NextResponse.json(
          {
            ok: false,
            error: "Validation failed",
            issues: parsed.error.issues.map((i) => ({
              field: i.path.join("."),
              message: i.message,
            })),
          },
          { status: 400 }
        );
      }

      const result = await executor(parsed.data, req);
      return NextResponse.json(result, { status: 200 });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unexpected tool error";
      return NextResponse.json({ ok: false, error: message }, { status: 500 });
    }
  };
}


3. Server Tool Route Handlers (src/app/api/voice/tools/*)
A. src/app/api/voice/tools/search-menu/route.ts


import { prisma } from "@/lib/prisma";
import { createVoiceToolHandler } from "@/lib/voice/tool-handler";
import {
  SearchMenuInputSchema,
  SearchMenuOutputSchema,
  formatNaira,
} from "@/lib/voice/tool-schemas";

export const POST = createVoiceToolHandler(
  SearchMenuInputSchema,
  async ({ query, category, dietaryTag }) => {
    const normalizedQuery = query?.toLowerCase();

    const items = await prisma.menuItem.findMany({
      where: {
        isAvailable: true, // Live 86 enforcement: AI never sells out-of-stock dishes
        category: category
          ? { slug: category.toLowerCase(), isActive: true }
          : { isActive: true },
        ...(dietaryTag ? { dietaryTags: { has: dietaryTag.toLowerCase() } } : {}),
        ...(normalizedQuery
          ? {
              OR: [
                { name: { contains: normalizedQuery, mode: "insensitive" } },
                { description: { contains: normalizedQuery, mode: "insensitive" } },
                { aliases: { has: normalizedQuery } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        modifierGroups: {
          include: {
            options: {
              where: { isAvailable: true },
              orderBy: { priceDeltaKobo: "asc" },
            },
          },
        },
      },
      take: 12,
      orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
    });

    return SearchMenuOutputSchema.parse({
      ok: true,
      currency: "NGN",
      items: items.map((item) => ({
        menuItemId: item.id,
        name: item.name,
        category: item.category.name,
        description: item.description,
        basePriceKobo: item.basePriceKobo,
        displayPrice: formatNaira(item.basePriceKobo),
        spiceLevel: item.spiceLevel,
        prepTimeMins: item.prepTimeMins,
        modifierGroups: item.modifierGroups.map((group) => ({
          groupName: group.name,
          isRequired: group.isRequired,
          maxSelections: group.maxSelections,
          options: group.options.map((opt) => ({
            modifierId: opt.id,
            name: opt.name,
            priceDeltaKobo: opt.priceDeltaKobo,
            displayDelta:
              opt.priceDeltaKobo > 0
                ? `+${formatNaira(opt.priceDeltaKobo)}`
                : "Included",
          })),
        })),
      })),
    });
  }
);



B. src/app/api/voice/tools/check-delivery-zone/route.ts

import { brandConfig } from "@/config/brand";
import { prisma } from "@/lib/prisma";
import { createVoiceToolHandler } from "@/lib/voice/tool-handler";
import {
  CheckDeliveryZoneInputSchema,
  CheckDeliveryZoneOutputSchema,
  formatNaira,
} from "@/lib/voice/tool-schemas";

export const POST = createVoiceToolHandler(
  CheckDeliveryZoneInputSchema,
  async ({ locationQuery }) => {
    const activeZones = await prisma.deliveryZone.findMany({
      where: { isActive: true },
    });

    const q = locationQuery.toLowerCase();
    const matched = activeZones.find(
      (z) =>
        q.includes(z.zoneName.toLowerCase()) ||
        z.zoneName.toLowerCase().includes(q)
    );

    if (!matched) {
      return CheckDeliveryZoneOutputSchema.parse({
        ok: true,
        deliverable: false,
        matchedQuery: locationQuery,
        zone: null,
        fallbackPickup: {
          available: true,
          address: brandConfig.flagshipAddress,
          estimatedPrepMins: 25,
        },
        guidanceForAgent: `Delivery is only available within Lagos zones. Politely inform the caller we do not deliver to ${locationQuery} yet, and offer scheduled pickup at ${brandConfig.flagshipAddress}.`,
      });
    }

    return CheckDeliveryZoneOutputSchema.parse({
      ok: true,
      deliverable: true,
      matchedQuery: locationQuery,
      zone: {
        deliveryZoneId: matched.id,
        zoneName: matched.zoneName,
        state: matched.state,
        deliveryFeeKobo: matched.deliveryFeeKobo,
        displayDeliveryFee: formatNaira(matched.deliveryFeeKobo),
        estimatedMins: matched.estimatedMins,
      },
      fallbackPickup: {
        available: true,
        address: brandConfig.flagshipAddress,
        estimatedPrepMins: 25,
      },
      guidanceForAgent: `Delivery to ${matched.zoneName} is available for ${formatNaira(matched.deliveryFeeKobo)} with an estimated arrival of ${matched.estimatedMins} minutes.`,
    });
  }
);


C. src/app/api/voice/tools/submit-order/route.ts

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
  return `MJ-${crypto.randomInt(1000, 9999)}`;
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


D. src/app/api/voice/tools/book-table/route.ts


import crypto from "node:crypto";
import { brandConfig } from "@/config/brand";
import { prisma } from "@/lib/prisma";
import { createVoiceToolHandler } from "@/lib/voice/tool-handler";
import {
  BookTableInputSchema,
  BookTableOutputSchema,
} from "@/lib/voice/tool-schemas";

export const POST = createVoiceToolHandler(
  BookTableInputSchema,
  async (input) => {
    const reservationCode = `RES-${crypto.randomInt(1000, 9999)}`;

    const reservation = await prisma.tableReservation.create({
      data: {
        reservationCode,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        partySize: input.partySize,
        dateTime: new Date(input.dateTime),
        seatingPreference: input.seatingPreference,
        specialOccasion: input.specialOccasion ?? null,
        status: "CONFIRMED",
        bookedVia: "VOICE_AI",
      },
    });

    return BookTableOutputSchema.parse({
      ok: true,
      reservationCode: reservation.reservationCode,
      customerName: reservation.customerName,
      partySize: reservation.partySize,
      dateTime: reservation.dateTime.toISOString(),
      seatingPreference: input.seatingPreference,
      location: brandConfig.flagshipAddress,
    });
  }
);


E. src/app/api/voice/tools/check-order-status/route.ts

import { prisma } from "@/lib/prisma";
import { createVoiceToolHandler } from "@/lib/voice/tool-handler";
import {
  CheckOrderStatusInputSchema,
  CheckOrderStatusOutputSchema,
  formatNaira,
} from "@/lib/voice/tool-schemas";

const STATUS_DESCRIPTIONS: Record<string, string> = {
  PENDING: "received and awaiting kitchen confirmation",
  CONFIRMED: "confirmed and queued for our chefs",
  PREPARING: "actively being cooked fresh in the kitchen",
  READY: "packed and ready for pickup or rider handoff",
  OUT_FOR_DELIVERY: "with a dispatch rider on the way to you",
  COMPLETED: "delivered and completed",
  CANCELLED: "cancelled",
};

export const POST = createVoiceToolHandler(
  CheckOrderStatusInputSchema,
  async ({ orderCode }) => {
    const order = await prisma.order.findUnique({
      where: { orderCode },
    });

    if (!order) {
      return CheckOrderStatusOutputSchema.parse({
        ok: true,
        found: false,
        orderCode,
        status: null,
        fulfillmentType: null,
        displayTotal: null,
        estimatedReadyText: null,
      });
    }

    return CheckOrderStatusOutputSchema.parse({
      ok: true,
      found: true,
      orderCode: order.orderCode,
      status: order.status,
      fulfillmentType: order.fulfillmentType,
      displayTotal: formatNaira(order.totalKobo),
      estimatedReadyText:
        STATUS_DESCRIPTIONS[order.status] ?? order.status.toLowerCase(),
    });
  }
);


4. Unified Browser Tool Dispatcher (src/lib/voice/client-tool-dispatcher.ts)

Wire this single dispatcher into both ElevenLabs (useConversation({ clientTools })) and OpenAI Realtime (RTCDataChannel response.function_call_arguments.done), so switching providers requires zero changes to your cart or UI code.

"use client";

import { useCartStore } from "@/store/cart-store";
import {
  AddToCartInputSchema,
  GetCartSummaryInputSchema,
  NavigateUiInputSchema,
  RemoveFromCartInputSchema,
  UpdateCartItemInputSchema,
  formatNaira,
} from "@/lib/voice/tool-schemas";

const SERVER_TOOL_ENDPOINTS: Record<string, string> = {
  search_menu: "/api/voice/tools/search-menu",
  check_delivery_zone: "/api/voice/tools/check-delivery-zone",
  submit_order: "/api/voice/tools/submit-order",
  book_table: "/api/voice/tools/book-table",
  check_order_status: "/api/voice/tools/check-order-status",
};

export interface UiNavigationCallbacks {
  onNavigate: (
    target: "menu" | "cart" | "checkout" | "reservations" | "tracker" | "about",
    opts?: { categorySlug?: string; orderCode?: string }
  ) => void;
  onToolActivity?: (label: string) => void;
}

/**
 * 1. Pass `createElevenLabsClientTools(callbacks)` directly to
 *    `useConversation({ clientTools })` from `@elevenlabs/react`.
 */
export function createElevenLabsClientTools(callbacks: UiNavigationCallbacks) {
  return {
    add_to_cart: async (rawArgs: unknown): Promise<string> => {
      const args = AddToCartInputSchema.parse(rawArgs);
      const result = await useCartStore.getState().addItemById(args);
      callbacks.onToolActivity?.(`Added ${result.itemName} to cart`);
      return JSON.stringify({
        ok: true,
        cartItemId: result.cartItemId,
        itemName: result.itemName,
        lineTotalDisplay: formatNaira(result.lineTotalKobo),
        cartSubtotalDisplay: formatNaira(result.cartSubtotalKobo),
      });
    },

    update_cart_item: async (rawArgs: unknown): Promise<string> => {
      const args = UpdateCartItemInputSchema.parse(rawArgs);
      const result = await useCartStore.getState().updateItemFromVoice(args);
      callbacks.onToolActivity?.(`Updated ${result.itemName} in cart`);
      return JSON.stringify({
        ok: true,
        cartItemId: result.cartItemId,
        cartSubtotalDisplay: formatNaira(result.cartSubtotalKobo),
      });
    },

    remove_from_cart: async (rawArgs: unknown): Promise<string> => {
      const args = RemoveFromCartInputSchema.parse(rawArgs);
      const removedName = useCartStore.getState().removeItem(args.cartItemId);
      callbacks.onToolActivity?.(`Removed ${removedName ?? "item"} from cart`);
      return JSON.stringify({
        ok: true,
        removed: Boolean(removedName),
        cartSubtotalDisplay: formatNaira(useCartStore.getState().getSubtotalKobo()),
      });
    },

    get_cart_summary: async (rawArgs: unknown): Promise<string> => {
      GetCartSummaryInputSchema.parse(rawArgs ?? {});
      const summary = useCartStore.getState().getVoiceSummary();
      return JSON.stringify({
        ok: true,
        itemCount: summary.items.length,
        subtotalKobo: summary.subtotalKobo,
        displaySubtotal: formatNaira(summary.subtotalKobo),
        estimatedVatKobo: summary.estimatedVatKobo,
        displayEstimatedTotalBeforeDelivery: formatNaira(
          summary.subtotalKobo + summary.estimatedVatKobo
        ),
        items: summary.items,
      });
    },

    navigate_ui: async (rawArgs: unknown): Promise<string> => {
      const args = NavigateUiInputSchema.parse(rawArgs);
      callbacks.onNavigate(args.target, {
        categorySlug: args.categorySlug,
        orderCode: args.orderCode,
      });
      return JSON.stringify({ ok: true, navigatedTo: args.target });
    },
  };
}

/**
 * 2. Call `dispatchOpenAiRealtimeTool(...)` whenever the WebRTC DataChannel
 *    emits a `response.function_call_arguments.done` event.
 */
export async function dispatchOpenAiRealtimeTool(
  toolName: string,
  rawJsonArgs: string,
  callbacks: UiNavigationCallbacks
): Promise<string> {
  const parsedArgs: unknown = rawJsonArgs ? JSON.parse(rawJsonArgs) : {};

  // A. Route browser/UI tools locally
  const clientTools = createElevenLabsClientTools(callbacks);
  if (toolName in clientTools) {
    const handler = clientTools[toolName as keyof typeof clientTools];
    return handler(parsedArgs);
  }

  // B. Proxy trusted server tools to Next.js Route Handlers (uses HttpOnly session cookie)
  const endpoint = SERVER_TOOL_ENDPOINTS[toolName];
  if (!endpoint) {
    return JSON.stringify({ ok: false, error: `Unknown tool: ${toolName}` });
  }

  const res = await fetch(endpoint, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parsedArgs),
  });

  const payload = await res.json();

  // Auto-open checkout/confirmation modal & clear cart once an order is placed
  if (toolName === "submit_order" && payload.ok && payload.orderCode) {
    useCartStore.getState().clearCart();
    callbacks.onToolActivity?.(`Order ${payload.orderCode} confirmed`);
    callbacks.onNavigate("checkout", { orderCode: payload.orderCode });
  }

  return JSON.stringify(payload);
}


Wiring Note for /api/voice/session/route.ts

When issuing an OpenAI Realtime ephemeral key, attach the signed HttpOnly cookie on the same NextResponse so dispatchOpenAiRealtimeTool is immediately authorized without exposing VOICE_WEBHOOK_SECRET:

import crypto from "node:crypto";
import { NextResponse } from "next/server";
import realtimeConfig from "@/config/openai-realtime-session.json";
import { signVoiceSessionCookie } from "@/lib/voice/tool-handler";

export async function POST() {
  const response = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(realtimeConfig),
  });

  if (!response.ok) {
    return NextResponse.json({ error: await response.text() }, { status: response.status });
  }

  const data = await response.json();
  const res = NextResponse.json({
    ephemeralKey: data.value,
    expiresAt: data.expires_at,
  });

  res.cookies.set("mj_voice_session", signVoiceSessionCookie(crypto.randomUUID()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 15,
    path: "/api/voice",
  });

  return res;
}

