import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { checkDeliveryZone } from "@/lib/services/delivery-service";
import { DeliveryZoneCheckSchema } from "@/lib/validators/commerce";

export async function POST(req: NextRequest) {
  try {
    const body: unknown = await req.json();
    const { locationQuery } = DeliveryZoneCheckSchema.parse(body);
    const result = await checkDeliveryZone(locationQuery);

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
