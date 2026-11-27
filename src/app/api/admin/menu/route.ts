import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireStaffApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { listMenuCatalog } from "@/lib/services/menu-service";

const CreateMenuItemSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(500),
  basePriceKobo: z.number().int().min(10000).max(50_000_000),
  imageUrl: z
    .string()
    .trim()
    .url()
    .default(
      "https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?auto=format&fit=crop&w=900&q=80"
    ),
  spiceLevel: z.enum(["NONE", "MILD", "MEDIUM", "HOT"]).default("MILD"),
  prepTimeMins: z.number().int().min(1).max(180).default(25),
  dietaryTags: z.array(z.string().trim().min(1)).default([]),
  aliases: z.array(z.string().trim().min(1)).default([]),
  isFeatured: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
});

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
    const input = CreateMenuItemSchema.parse(body);

    const created = await prisma.menuItem.create({
      data: {
        categoryId: input.categoryId,
        name: input.name,
        slug: slugify(input.name),
        description: input.description,
        basePriceKobo: input.basePriceKobo,
        imageUrl: input.imageUrl,
        spiceLevel: input.spiceLevel,
        prepTimeMins: input.prepTimeMins,
        dietaryTags: input.dietaryTags.map((t) => t.toLowerCase()),
        aliases: input.aliases.map((a) => a.toLowerCase()),
        isFeatured: input.isFeatured,
        isAvailable: input.isAvailable,
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        modifierGroups: { include: { options: true } },
      },
    });

    return NextResponse.json({ ok: true, item: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
