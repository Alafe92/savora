import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { initializePaystackTransaction } from "@/lib/payments/paystack";
import { prisma } from "@/lib/prisma";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { PaystackInitRequestSchema } from "@/lib/validators/commerce";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = await checkDistributedRateLimit(`paystack-init:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many payment requests. Please wait a moment." },
        { status: 429 }
      );
    }

    const body: unknown = await req.json();
    const { orderCode, customerEmail } = PaystackInitRequestSchema.parse(body);

    const order = await prisma.order.findUnique({
      where: { orderCode },
    });

    if (!order) {
      return NextResponse.json(
        { ok: false, error: `Order ${orderCode} not found.` },
        { status: 404 }
      );
    }

    if (order.paymentStatus === "PAID") {
      return NextResponse.json(
        { ok: false, error: `Order ${orderCode} is already paid.` },
        { status: 409 }
      );
    }

    const tx = await initializePaystackTransaction({
      orderCode: order.orderCode,
      amountKobo: order.totalKobo,
      customerEmail: customerEmail ?? order.customerEmail,
      customerPhone: order.customerPhone,
    });

    await prisma.order.update({
      where: { id: order.id },
      data: {
        paystackRef: tx.reference,
        paymentStatus: "PENDING",
      },
    });

    return NextResponse.json({
      ok: true,
      orderCode: order.orderCode,
      amountKobo: order.totalKobo,
      reference: tx.reference,
      authorizationUrl: tx.authorizationUrl,
      accessCode: tx.accessCode,
      isMockMode: tx.isMockMode,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
