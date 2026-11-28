import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { createServerVerifiedOrder } from "@/lib/services/order-service";
import { CreateOrderRequestSchema } from "@/lib/validators/commerce";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = await checkDistributedRateLimit(`orders:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many order requests. Please wait a moment." },
        { status: 429 }
      );
    }

    const body: unknown = await req.json();
    const input = CreateOrderRequestSchema.parse(body);
    const result = await createServerVerifiedOrder(input);

    return NextResponse.json(
      {
        ok: true,
        orderCode: result.order.orderCode,
        status: result.order.status,
        fulfillmentType: result.order.fulfillmentType,
        subtotalKobo: result.order.subtotalKobo,
        discountKobo: result.quote.discountKobo,
        deliveryFeeKobo: result.order.deliveryFeeKobo,
        vatKobo: result.order.vatKobo,
        totalKobo: result.order.totalKobo,
        displayTotal: result.displayTotal,
        paymentMethod: result.order.paymentMethod,
        paymentStatus: result.order.paymentStatus,
        paymentUrl: result.paymentUrl,
        paymentReference: result.paymentReference,
        isPaymentMock: result.isPaymentMock,
        trackingPath: result.trackingPath,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
