import { listMenuCatalog } from "@/lib/services/menu-service";
import { createVoiceToolHandler } from "@/lib/voice/tool-handler";
import {
  SearchMenuInputSchema,
  SearchMenuOutputSchema,
  formatNaira,
} from "@/lib/voice/tool-schemas";

const PHONETIC_ALIASES: Array<[RegExp, string]> = [
  [/\b(jolo|jollof|jolloff|jolof)\b/gi, "jollof"],
  [/\b(agusi|egoosey|egwusi|egusi)\b/gi, "egusi"],
  [/\b(soya|soyah|suyah|suya)\b/gi, "suya"],
  [/\b(ashun|asoon|assun|asun)\b/gi, "asun"],
  [/\b(dohdoh|dodo|plantain)\b/gi, "dodo"],
  [/\b(moy\s*moy|moimoi|moi-moi|moymoy)\b/gi, "moi-moi"],
  [/\b(poundo|pounded)\b/gi, "pounded yam"],
  [/\b(offada|ofada)\b/gi, "ofada"],
  [/\b(aboola|abula|amala|ewedu)\b/gi, "amala"],
  [/\b(efo|effort\s*riro|efo\s*riro)\b/gi, "efo riro"],
  [/\b(okro|okra)\b/gi, "okra"],
  [/\b(croacker|croaker|bole|fish)\b/gi, "croaker"],
  [/\b(gizzard|gizdodo|gizzdodo)\b/gi, "gizdodo"],
  [/\b(sobo|zobo|hibiscus)\b/gi, "zobo"],
  [/\b(chapman|mocktail)\b/gi, "chapman"],
  [/\b(puff\s*puff|small\s*chops|samosa)\b/gi, "small chops"],
];

function normalizePhoneticQuery(raw?: string): string | undefined {
  if (!raw) return undefined;
  let cleaned = raw.trim().toLowerCase();
  if (!cleaned) return undefined;

  for (const [pattern, canonical] of PHONETIC_ALIASES) {
    if (pattern.test(cleaned)) {
      cleaned = canonical;
      break;
    }
  }
  return cleaned;
}

export const POST = createVoiceToolHandler(
  SearchMenuInputSchema,
  async ({ query, category, dietaryTag }) => {
    const normalizedQuery = normalizePhoneticQuery(query);

    let { items } = await listMenuCatalog({
      query: normalizedQuery,
      category,
      dietaryTag,
      includeUnavailable: "false",
    });

    // If a multi-word spoken phrase didn't match verbatim, try individual words
    if (items.length === 0 && query) {
      const tokens = query
        .toLowerCase()
        .split(/\s+/)
        .map((t) => normalizePhoneticQuery(t) ?? t)
        .filter((t) => t.length >= 3);

      for (const token of tokens) {
        const retry = await listMenuCatalog({
          query: token,
          category,
          includeUnavailable: "false",
        });
        if (retry.items.length > 0) {
          items = retry.items;
          break;
        }
      }
    }

    // Final fallback: return top featured available dishes so the concierge can suggest real options
    if (items.length === 0) {
      const fallback = await listMenuCatalog({
        category,
        includeUnavailable: "false",
      });
      items = fallback.items;
    }

    return SearchMenuOutputSchema.parse({
      ok: true,
      currency: "NGN",
      items: items.slice(0, 12).map((item) => ({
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
