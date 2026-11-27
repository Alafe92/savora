import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { calculateOrderQuote } from "@/lib/services/order-service";
import { formatNaira } from "@/lib/utils";
import { QuoteOrderRequestSchema } from "@/lib/validators/commerce";

export async function POST(req: NextRequest) {
  try {
    const body: unknown = await req.json();
    const input = QuoteOrderRequestSchema.parse(body);
    const quote = await calculateOrderQuote(input);

    return NextResponse.json({
      ok: true,
      subtotalKobo: quote.subtotalKobo,
      discountKobo: quote.discountKobo,
      appliedPromoCode: quote.appliedPromoCode,
      deliveryFeeKobo: quote.deliveryFeeKobo,
      vatKobo: quote.vatKobo,
      totalKobo: quote.totalKobo,
      displayTotal: formatNaira(quote.totalKobo),
      deliveryZone: quote.deliveryZone,
      items: quote.lines,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
