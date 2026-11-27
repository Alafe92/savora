import { NextRequest } from "next/server";
import { getOrderTrackingByCode } from "@/lib/services/order-service";
import { OrderCodeParamSchema } from "@/lib/validators/commerce";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ orderCode: string }> }
) {
  const { orderCode: rawCode } = await context.params;
  const parsed = OrderCodeParamSchema.safeParse(rawCode);

  if (!parsed.success) {
    return new Response(JSON.stringify({ ok: false, error: "Invalid order code" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const orderCode = parsed.data;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let lastSnapshot = "";
      let closed = false;

      const sendEvent = (eventName: string, data: unknown) => {
        if (closed) return;
        const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
        controller.enqueue(encoder.encode(payload));
      };

      const pushIfChanged = async () => {
        try {
          const tracking = await getOrderTrackingByCode(orderCode);
          if (!tracking) {
            sendEvent("error", { message: "Order not found" });
            return false;
          }

          const serialized = JSON.stringify({
            status: tracking.status,
            paymentStatus: tracking.paymentStatus,
            stageIndex: tracking.stageIndex,
            updatedAt: tracking.updatedAt,
          });

          if (serialized !== lastSnapshot) {
            lastSnapshot = serialized;
            sendEvent("order", { ok: true, order: tracking });
          }

          return (
            tracking.status !== "COMPLETED" && tracking.status !== "CANCELLED"
          );
        } catch (err) {
          sendEvent("error", {
            message: err instanceof Error ? err.message : "Stream poll failed",
          });
          return true;
        }
      };

      const shouldContinue = await pushIfChanged();
      if (!shouldContinue) {
        closed = true;
        controller.close();
        return;
      }

      const interval = setInterval(async () => {
        if (req.signal.aborted || closed) {
          clearInterval(interval);
          return;
        }
        const active = await pushIfChanged();
        if (!active && !closed) {
          clearInterval(interval);
          closed = true;
          controller.close();
        }
      }, 3000);

      req.signal.addEventListener("abort", () => {
        clearInterval(interval);
        if (!closed) {
          closed = true;
          controller.close();
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
