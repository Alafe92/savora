import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getOrderTrackingByCode } from "@/lib/services/order-service";
import { OrderCodeParamSchema } from "@/lib/validators/commerce";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const { orderCode: rawCode } = await context.params;
    const orderCode = OrderCodeParamSchema.parse(rawCode);
    const tracking = await getOrderTrackingByCode(orderCode);

    if (!tracking) {
      return NextResponse.json(
        { ok: false, error: `Order ${orderCode} was not found.` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      order: tracking,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
