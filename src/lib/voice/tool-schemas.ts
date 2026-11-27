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
    .regex(/^SV-[A-Z0-9]{4,8}$/, "Order code must look like SV-4821"),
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