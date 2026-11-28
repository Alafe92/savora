import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { sendOrderStatusUpdateNotification } from "@/lib/notifications";
import { verifyPaystackTransaction } from "@/lib/payments/paystack";
import { prisma } from "@/lib/prisma";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { PaystackVerifyRequestSchema } from "@/lib/validators/commerce";

async function processVerification(reference: string) {
  const order = await prisma.order.findUnique({
    where: { paystackRef: reference },
  });

  if (!order) {
    return NextResponse.json(
      { ok: false, error: "No order matched that payment reference." },
      { status: 404 }
    );
  }

  if (order.paymentStatus === "PAID") {
    return NextResponse.json({
      ok: true,
      verified: true,
      alreadyPaid: true,
      orderCode: order.orderCode,
      paymentStatus: order.paymentStatus,
      orderStatus: order.status,
    });
  }

  const verification = await verifyPaystackTransaction(reference, order.totalKobo);

  if (!verification.verified) {
    return NextResponse.json(
      {
        ok: false,
        verified: false,
        orderCode: order.orderCode,
        status: verification.status,
        error: "Payment could not be verified.",
      },
      { status: 402 }
    );
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      paymentStatus: "PAID",
      status: order.status === "PENDING" ? "CONFIRMED" : order.status,
    },
  });

  void sendOrderStatusUpdateNotification(updated.id);

  return NextResponse.json({
    ok: true,
    verified: true,
    orderCode: updated.orderCode,
    paymentStatus: updated.paymentStatus,
    orderStatus: updated.status,
    isMockMode: verification.isMockMode,
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = await checkDistributedRateLimit(`paystack-verify:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many payment verification attempts. Please wait." },
        { status: 429 }
      );
    }

    const body: unknown = await req.json();
    const parsed = PaystackVerifyRequestSchema.parse(body);
    return processVerification(parsed.reference);
  } catch (error) {
    return handleApiError(error);
  }
}
