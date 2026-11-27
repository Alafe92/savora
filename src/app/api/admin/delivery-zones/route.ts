import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireStaffApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

const CreateZoneSchema = z.object({
  state: z.string().trim().min(2).max(60).default("Lagos"),
  zoneName: z.string().trim().min(2).max(100),
  deliveryFeeKobo: z.number().int().min(0).max(5_000_000),
  estimatedMins: z.number().int().min(5).max(180),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const guard = await requireStaffApiSession(["ADMIN"]);
  if (!guard.ok) return guard.response;

  try {
    const zones = await prisma.deliveryZone.findMany({
      orderBy: [{ deliveryFeeKobo: "asc" }, { zoneName: "asc" }],
    });
    return NextResponse.json({ ok: true, zones });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireStaffApiSession(["ADMIN"]);
  if (!guard.ok) return guard.response;

  try {
    const body: unknown = await req.json();
    const data = CreateZoneSchema.parse(body);

    const created = await prisma.deliveryZone.create({ data });
    return NextResponse.json({ ok: true, zone: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
