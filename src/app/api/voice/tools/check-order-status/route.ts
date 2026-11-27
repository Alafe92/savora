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
