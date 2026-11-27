import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireStaffApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

const UpdateMenuItemSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(5).max(500).optional(),
  basePriceKobo: z.number().int().min(10000).max(50_000_000).optional(),
  spiceLevel: z.enum(["NONE", "MILD", "MEDIUM", "HOT"]).optional(),
  prepTimeMins: z.number().int().min(1).max(180).optional(),
  isAvailable: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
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
    const updates = UpdateMenuItemSchema.parse(body);

    const updated = await prisma.menuItem.update({
      where: { id },
      data: updates,
    });

    return NextResponse.json({ ok: true, item: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaffApiSession(["ADMIN"]);
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    await prisma.menuItem.delete({ where: { id } });
    return NextResponse.json({ ok: true, deletedId: id });
  } catch (error) {
    return handleApiError(error);
  }
}
