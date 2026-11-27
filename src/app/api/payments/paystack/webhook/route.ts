import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendOrderStatusUpdateNotification } from "@/lib/notifications";
import { verifyPaystackWebhookSignature } from "@/lib/payments/paystack";
import { prisma } from "@/lib/prisma";

const PaystackWebhookSchema = z.object({
  event: z.string(),
  data: z.object({
    reference: z.string().min(1),
    amount: z.number().int().nonnegative(),
    status: z.string().optional(),
  }),
});

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature");

  if (!verifyPaystackWebhookSignature(rawBody, signature)) {
    return NextResponse.json(
      { ok: false, error: "Invalid Paystack webhook signature." },
      { status: 401 }
    );
  }

  let parsedPayload: z.infer<typeof PaystackWebhookSchema>;
  try {
    const json: unknown = JSON.parse(rawBody);
    parsedPayload = PaystackWebhookSchema.parse(json);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid webhook payload." },
      { status: 400 }
    );
  }

  if (parsedPayload.event === "charge.success") {
    const { reference, amount } = parsedPayload.data;
    const order = await prisma.order.findUnique({
      where: { paystackRef: reference },
    });

    if (order && order.paymentStatus !== "PAID" && amount >= order.totalKobo) {
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: "PAID",
          status: order.status === "PENDING" ? "CONFIRMED" : order.status,
        },
      });
      void sendOrderStatusUpdateNotification(updated.id);
    }
  }

  return NextResponse.json({ ok: true, received: true });
}
