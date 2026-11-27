import { z } from "zod";
import { FulfillmentTypeSchema, PaymentMethodSchema, SeatingPreferenceSchema } from "@/lib/voice/tool-schemas";

export const MenuQuerySchema = z.object({
  category: z.string().trim().max(64).optional(),
  query: z.string().trim().max(100).optional(),
  dietaryTag: z.string().trim().max(40).optional(),
  spiceLevel: z.enum(["NONE", "MILD", "MEDIUM", "HOT"]).optional(),
  featured: z.enum(["true", "false"]).optional(),
  includeUnavailable: z.enum(["true", "false"]).optional(),
});

export const DeliveryZoneCheckSchema = z.object({
  locationQuery: z.string().trim().min(2, "Please enter a neighborhood or street in Lagos").max(140),
});

export const OrderLineRequestSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50),
  selectedModifierIds: z.array(z.string().min(1)).default([]),
  specialNote: z.string().trim().max(240).optional(),
});

export const QuoteOrderRequestSchema = z.object({
  fulfillmentType: FulfillmentTypeSchema,
  deliveryZoneId: z.string().min(1).optional().nullable(),
  promoCode: z.string().trim().max(32).optional().nullable(),
  items: z.array(OrderLineRequestSchema).min(1, "Cart cannot be empty"),
});

export const WebPaymentMethodSchema = z.enum([
  "PAYSTACK_ONLINE",
  "STRIPE_ONLINE",
  "PAY_ON_DELIVERY",
  "PAY_AT_PICKUP",
]);

export const CreateOrderRequestSchema = z
  .object({
    channel: z.enum(["VOICE_AI", "WEB_DIRECT", "HYBRID"]).default("WEB_DIRECT"),
    fulfillmentType: FulfillmentTypeSchema,
    customerName: z.string().trim().min(2, "Please enter your full name").max(100),
    customerPhone: z
      .string()
      .trim()
      .min(7, "Please enter a valid phone number")
      .max(20)
      .regex(/^[+\d\s()-]+$/, "Invalid phone number format"),
    customerEmail: z
      .string()
      .trim()
      .email("Please enter a valid email address")
      .optional()
      .or(z.literal("")),
    deliveryZoneId: z.string().min(1).optional().nullable(),
    deliveryAddress: z.string().trim().min(5).max(250).optional().nullable(),
    scheduledFor: z.string().trim().min(1).max(64).default("ASAP"),
    paymentMethod: WebPaymentMethodSchema,
    specialInstructions: z.string().trim().max(300).optional().nullable(),
    promoCode: z.string().trim().max(32).optional().nullable(),
    voiceSessionId: z.string().trim().max(120).optional().nullable(),
    items: z.array(OrderLineRequestSchema).min(1, "Your order must contain at least one item"),
  })
  .superRefine((data, ctx) => {
    if (data.fulfillmentType === "DELIVERY") {
      if (!data.deliveryZoneId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["deliveryZoneId"],
          message: "Please select a Lagos delivery zone.",
        });
      }
      if (!data.deliveryAddress || data.deliveryAddress.trim().length < 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["deliveryAddress"],
          message: "Please provide a complete Lagos street address.",
        });
      }
      if (data.paymentMethod === "PAY_AT_PICKUP") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["paymentMethod"],
          message: "Pay at Pickup is only valid for Pickup orders.",
        });
      }
    }

    if (data.fulfillmentType === "PICKUP" && data.paymentMethod === "PAY_ON_DELIVERY") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["paymentMethod"],
        message: "Pay on Delivery is only valid for Delivery orders.",
      });
    }
  });

export const OrderCodeParamSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^SV-[A-Z0-9]{4,8}$/, "Invalid order code format (expected SV-XXXX)");

export const CreateReservationRequestSchema = z.object({
  customerName: z.string().trim().min(2, "Please enter your name").max(100),
  customerPhone: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone number")
    .max(20)
    .regex(/^[+\d\s()-]+$/, "Invalid phone number format"),
  customerEmail: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .optional()
    .or(z.literal("")),
  partySize: z.number().int().min(1, "Minimum 1 guest").max(20, "Maximum 20 guests per online booking"),
  dateTime: z.string().datetime({ offset: true, message: "Please select a valid date and time" }),
  seatingPreference: SeatingPreferenceSchema.default("NO_PREFERENCE"),
  specialOccasion: z.string().trim().max(120).optional().nullable(),
  bookedVia: z.enum(["VOICE_AI", "WEB"]).default("WEB"),
});

export const PaystackInitRequestSchema = z.object({
  orderCode: OrderCodeParamSchema,
  customerEmail: z.string().trim().email().optional(),
});

export const PaystackVerifyRequestSchema = z.object({
  reference: z.string().trim().min(4).max(120),
});

export type MenuQueryInput = z.infer<typeof MenuQuerySchema>;
export type QuoteOrderInput = z.infer<typeof QuoteOrderRequestSchema>;
export type CreateOrderInput = z.infer<typeof CreateOrderRequestSchema>;
export type CreateReservationInput = z.infer<typeof CreateReservationRequestSchema>;
export type VoicePaymentMethod = z.infer<typeof PaymentMethodSchema>;
