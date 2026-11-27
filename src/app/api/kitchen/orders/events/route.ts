import { NextRequest } from "next/server";
import { requireStaffApiSession } from "@/lib/auth-guard";
import { listActiveKitchenOrders } from "@/app/api/kitchen/orders/route";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireStaffApiSession(["ADMIN", "KITCHEN", "STAFF"]);
  if (!guard.ok) return guard.response;

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let lastDigest = "";
      let closed = false;

      const pushSnapshot = async () => {
        try {
          const orders = await listActiveKitchenOrders();
          const serializedOrders = orders.map((o) => ({
            ...o,
            createdAt: o.createdAt.toISOString(),
            updatedAt: o.updatedAt.toISOString(),
          }));

          const digest = serializedOrders
            .map((o) => `${o.id}:${o.status}:${o.updatedAt}`)
            .join("|");

          if (digest !== lastDigest && !closed) {
            lastDigest = digest;
            controller.enqueue(
              encoder.encode(
                `event: tickets\ndata: ${JSON.stringify({ ok: true, orders: serializedOrders })}\n\n`
              )
            );
          }
        } catch {
          // keep stream alive on transient poll errors
        }
      };

      await pushSnapshot();

      const interval = setInterval(async () => {
        if (req.signal.aborted || closed) {
          clearInterval(interval);
          return;
        }
        await pushSnapshot();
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
