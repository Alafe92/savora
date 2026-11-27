import { NextResponse } from "next/server";
import { brandConfig } from "@/config/brand";
import { handleApiError } from "@/lib/api-response";
import { listActiveDeliveryZones } from "@/lib/services/delivery-service";

export async function GET() {
  try {
    const zones = await listActiveDeliveryZones();
    return NextResponse.json({
      ok: true,
      allowedState: brandConfig.deliveryPolicy.allowedState,
      flagshipAddress: brandConfig.flagshipAddress,
      zones,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
