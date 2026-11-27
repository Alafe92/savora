import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireStaffApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_MENU_INCLUDE,
  syncDishSizePricing,
} from "@/lib/services/admin-menu-service";
import { listMenuCatalog } from "@/lib/services/menu-service";
import { AdminCreateDishSchema } from "@/lib/validators/admin-menu";

function slugify(input: string): string {
  return `${input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}-${Date.now().toString(36).slice(-4)}`;
}

export async function GET() {
  const guard = await requireStaffApiSession(["ADMIN"]);
  if (!guard.ok) return guard.response;

  try {
    const catalog = await listMenuCatalog({ includeUnavailable: "true" });
    return NextResponse.json({ ok: true, ...catalog });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireStaffApiSession(["ADMIN"]);
  if (!guard.ok) return guard.response;

  try {
    const body: unknown = await req.json();
    const input = AdminCreateDishSchema.parse(body);
    const effectiveBasePriceKobo =
      input.sizePricesKobo?.smallKobo ?? input.basePriceKobo;

    const created = await prisma.$transaction(async (tx) => {
      const dish = await tx.menuItem.create({
        data: {
          categoryId: input.categoryId,
          name: input.name,
          slug: slugify(input.name),
          description: input.description,
          basePriceKobo: effectiveBasePriceKobo,
          imageUrl: input.imageUrl,
          spiceLevel: input.spiceLevel,
          prepTimeMins: input.prepTimeMins,
          dietaryTags: input.dietaryTags.map((t) => t.toLowerCase()),
          aliases: input.aliases.map((a) => a.toLowerCase()),
          isFeatured: input.isFeatured,
          isAvailable: input.isAvailable,
        },
      });

      if (input.sizePricesKobo) {
        await syncDishSizePricing(tx, dish.id, input.sizePricesKobo);
      }

      return tx.menuItem.findUniqueOrThrow({
        where: { id: dish.id },
        include: ADMIN_MENU_INCLUDE,
      });
    });

    return NextResponse.json({ ok: true, item: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
