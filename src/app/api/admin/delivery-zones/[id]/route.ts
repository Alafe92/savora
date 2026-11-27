import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireStaffApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

const UpdateZoneSchema = z.object({
  zoneName: z.string().trim().min(2).max(100).optional(),
  deliveryFeeKobo: z.number().int().min(0).max(5_000_000).optional(),
  estimatedMins: z.number().int().min(5).max(180).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaffApiSession(["ADMIN"]);
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const body: unknown = await req.json();
    const updates = UpdateZoneSchema.parse(body);

    const updated = await prisma.deliveryZone.update({
      where: { id },
      data: updates,
    });
    return NextResponse.json({ ok: true, zone: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
