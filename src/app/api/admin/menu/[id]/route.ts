import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { handleApiError } from "@/lib/api-response";
import { requireStaffApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_MENU_INCLUDE,
  syncDishSizePricing,
} from "@/lib/services/admin-menu-service";
import { AdminUpdateDishSchema } from "@/lib/validators/admin-menu";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaffApiSession(["ADMIN"]);
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    const body: unknown = await req.json();
    const input = AdminUpdateDishSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      const { sizePricesKobo, dietaryTags, aliases, ...rest } = input;
      const effectiveBasePriceKobo =
        sizePricesKobo?.smallKobo ?? rest.basePriceKobo;

      await tx.menuItem.update({
        where: { id },
        data: {
          ...rest,
          ...(effectiveBasePriceKobo !== undefined
            ? { basePriceKobo: effectiveBasePriceKobo }
            : {}),
          ...(dietaryTags !== undefined
            ? { dietaryTags: dietaryTags.map((t) => t.toLowerCase()) }
            : {}),
          ...(aliases !== undefined
            ? { aliases: aliases.map((a) => a.toLowerCase()) }
            : {}),
        },
      });

      if (sizePricesKobo) {
        await syncDishSizePricing(tx, id, sizePricesKobo);
      }

      return tx.menuItem.findUniqueOrThrow({
        where: { id },
        include: ADMIN_MENU_INCLUDE,
      });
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
    await prisma.$transaction(async (tx) => {
      await tx.menuItem.delete({ where: { id } });
      await tx.modifierGroup.deleteMany({
        where: { slug: `portion-size-${id}` },
      });
    });
    return NextResponse.json({ ok: true, deletedId: id });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "This dish has past customer orders and cannot be deleted. Toggle it to Out of Stock (86'd) instead.",
        },
        { status: 409 }
      );
    }
    return handleApiError(error);
  }
}
