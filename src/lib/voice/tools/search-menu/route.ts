import { prisma } from "@/lib/prisma";
import { createVoiceToolHandler } from "@/lib/voice/tool-handler";
import {
  SearchMenuInputSchema,
  SearchMenuOutputSchema,
  formatNaira,
} from "@/lib/voice/tool-schemas";

export const POST = createVoiceToolHandler(
  SearchMenuInputSchema,
  async ({ query, category, dietaryTag }) => {
    const normalizedQuery = query?.toLowerCase();

    const items = await prisma.menuItem.findMany({
      where: {
        isAvailable: true, // Live 86 enforcement: AI never sells out-of-stock dishes
        category: category
          ? { slug: category.toLowerCase(), isActive: true }
          : { isActive: true },
        ...(dietaryTag ? { dietaryTags: { has: dietaryTag.toLowerCase() } } : {}),
        ...(normalizedQuery
          ? {
              OR: [
                { name: { contains: normalizedQuery, mode: "insensitive" } },
                { description: { contains: normalizedQuery, mode: "insensitive" } },
                { aliases: { has: normalizedQuery } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        modifierGroups: {
          include: {
            options: {
              where: { isAvailable: true },
              orderBy: { priceDeltaKobo: "asc" },
            },
          },
        },
      },
      take: 12,
      orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
    });

    return SearchMenuOutputSchema.parse({
      ok: true,
      currency: "NGN",
      items: items.map((item) => ({
        menuItemId: item.id,
        name: item.name,
        category: item.category.name,
        description: item.description,
        basePriceKobo: item.basePriceKobo,
        displayPrice: formatNaira(item.basePriceKobo),
        spiceLevel: item.spiceLevel,
        prepTimeMins: item.prepTimeMins,
        modifierGroups: item.modifierGroups.map((group) => ({
          groupName: group.name,
          isRequired: group.isRequired,
          maxSelections: group.maxSelections,
          options: group.options.map((opt) => ({
            modifierId: opt.id,
            name: opt.name,
            priceDeltaKobo: opt.priceDeltaKobo,
            displayDelta:
              opt.priceDeltaKobo > 0
                ? `+${formatNaira(opt.priceDeltaKobo)}`
                : "Included",
          })),
        })),
      })),
    });
  }
);