import { createServerVerifiedOrder } from "@/lib/services/order-service";
import { createVoiceToolHandler } from "@/lib/voice/tool-handler";
import {
  SubmitOrderInputSchema,
  SubmitOrderOutputSchema,
  formatNaira,
} from "@/lib/voice/tool-schemas";

export const POST = createVoiceToolHandler(
  SubmitOrderInputSchema,
  async (input) => {
    const result = await createServerVerifiedOrder({
      channel: "VOICE_AI",
      fulfillmentType: input.fulfillmentType,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      deliveryZoneId: input.deliveryZoneId ?? null,
      deliveryAddress: input.deliveryAddress ?? null,
      scheduledFor: input.scheduledTime,
      paymentMethod: input.paymentMethod,
      specialInstructions: input.specialInstructions ?? null,
      items: input.items,
    });

    return SubmitOrderOutputSchema.parse({
      ok: true,
      orderCode: result.order.orderCode,
      status: result.order.status,
      fulfillmentType: input.fulfillmentType,
      subtotalKobo: result.order.subtotalKobo,
      deliveryFeeKobo: result.order.deliveryFeeKobo,
      vatKobo: result.order.vatKobo,
      totalKobo: result.order.totalKobo,
      displayTotal: formatNaira(result.order.totalKobo),
      paymentMethod: input.paymentMethod,
      paymentUrl: result.paymentUrl,
      trackingPath: result.trackingPath,
    });
  }
);
