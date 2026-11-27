import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { listMenuCatalog } from "@/lib/services/menu-service";
import { MenuQuerySchema } from "@/lib/validators/commerce";

export async function GET(req: NextRequest) {
  try {
    const rawParams = Object.fromEntries(req.nextUrl.searchParams.entries());
    const filters = MenuQuerySchema.parse(rawParams);
    const catalog = await listMenuCatalog(filters);

    return NextResponse.json({
      ok: true,
      currency: "NGN",
      ...catalog,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
