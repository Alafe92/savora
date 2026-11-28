import { NextResponse } from "next/server";
import { brandConfig, isKitchenCurrentlyOpen } from "@/config/brand";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      brand: brandConfig.name,
      kitchenOpen: isKitchenCurrentlyOpen(),
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[HEALTH_ERROR]", error);
    return NextResponse.json(
      {
        ok: false,
        brand: brandConfig.name,
        kitchenOpen: isKitchenCurrentlyOpen(),
        database: "disconnected",
        error:
          process.env.NODE_ENV === "production"
            ? "Service unavailable"
            : error instanceof Error
              ? error.message
              : "Database error",
      },
      { status: 503 }
    );
  }
}
