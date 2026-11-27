import { listActiveDeliveryZones } from "@/lib/services/delivery-service";
import { listMenuCatalog } from "@/lib/services/menu-service";
import type {
  StoreCategory,
  StoreDeliveryZone,
  StoreMenuItem,
} from "@/types/storefront";

export interface StorefrontBootstrapData {
  categories: StoreCategory[];
  items: StoreMenuItem[];
  deliveryZones: StoreDeliveryZone[];
  isDatabaseConnected: boolean;
}

const FALLBACK_CATEGORIES: StoreCategory[] = [
  { id: "cat-rice", name: "Rice Dishes", slug: "rice-dishes", description: "Smoky party firewood Jollof, native Ofada, and savory coconut rice.", sortOrder: 1 },
  { id: "cat-soups", name: "Soups & Swallows", slug: "soups-swallows", description: "Slow-simmered traditional Nigerian soups paired with silky swallows.", sortOrder: 2 },
  { id: "cat-grill", name: "Grilled & Suya", slug: "grilled-suya", description: "Charcoal-grilled croaker, Yaji-dusted beef suya, and peppered meats.", sortOrder: 3 },
  { id: "cat-sides", name: "Platters & Sides", slug: "sides", description: "Sweet caramelized dodo, steamed moi-moi, yam porridge, and crisp salads.", sortOrder: 4 },
  { id: "cat-chops", name: "Small Chops", slug: "small-chops", description: "Golden puff-puff, meat pies, spring rolls, samosas, and gizzdodo bites.", sortOrder: 5 },
  { id: "cat-combos", name: "Family Combos", slug: "combos", description: "Generous sharing trays built for Sunday family feasts and Lagos gatherings.", sortOrder: 6 },
  { id: "cat-drinks", name: "Drinks & Zobo", slug: "drinks", description: "House-brewed spiced hibiscus zobo, classic Chapman, and chilled refreshers.", sortOrder: 7 },
];

const FALLBACK_ZONES: StoreDeliveryZone[] = [
  { id: "zone-lekki1", state: "Lagos", zoneName: "Lekki Phase 1", deliveryFeeKobo: 150000, estimatedMins: 25, isActive: true },
  { id: "zone-vi", state: "Lagos", zoneName: "Victoria Island", deliveryFeeKobo: 200000, estimatedMins: 30, isActive: true },
  { id: "zone-ikoyi", state: "Lagos", zoneName: "Ikoyi", deliveryFeeKobo: 200000, estimatedMins: 30, isActive: true },
  { id: "zone-oniru", state: "Lagos", zoneName: "Oniru / Lekki Right", deliveryFeeKobo: 180000, estimatedMins: 28, isActive: true },
  { id: "zone-chevron", state: "Lagos", zoneName: "Chevron / Lekki Phase 2", deliveryFeeKobo: 250000, estimatedMins: 35, isActive: true },
  { id: "zone-ajah", state: "Lagos", zoneName: "Ajah", deliveryFeeKobo: 300000, estimatedMins: 45, isActive: true },
  { id: "zone-yaba", state: "Lagos", zoneName: "Yaba", deliveryFeeKobo: 280000, estimatedMins: 45, isActive: true },
  { id: "zone-surulere", state: "Lagos", zoneName: "Surulere", deliveryFeeKobo: 300000, estimatedMins: 50, isActive: true },
  { id: "zone-gbagada", state: "Lagos", zoneName: "Gbagada", deliveryFeeKobo: 300000, estimatedMins: 45, isActive: true },
  { id: "zone-ikeja", state: "Lagos", zoneName: "Ikeja", deliveryFeeKobo: 350000, estimatedMins: 55, isActive: true },
];

const FALLBACK_ITEMS: StoreMenuItem[] = [
  {
    id: "demo-jollof",
    categoryId: "cat-rice",
    category: { id: "cat-rice", name: "Rice Dishes", slug: "rice-dishes" },
    name: "Smoky Firewood Party Jollof",
    slug: "smoky-firewood-party-jollof",
    description:
      "Signature Lagos-style long-grain parboiled rice slow-cooked over hardwood smoke in rich roasted tomato, tatase, and thyme reduction.",
    basePriceKobo: 450000,
    imageUrl: "https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?auto=format&fit=crop&w=900&q=80",
    spiceLevel: "MEDIUM",
    dietaryTags: ["halal", "signature"],
    prepTimeMins: 20,
    isAvailable: true,
    isFeatured: true,
    aliases: ["party jollof", "smoky jollof", "jollof"],
    modifierGroups: [
      {
        id: "grp-size",
        name: "Portion Size",
        slug: "portion-size",
        isRequired: true,
        maxSelections: 1,
        sortOrder: 1,
        options: [
          { id: "opt-reg", name: "Regular", priceDeltaKobo: 0, isAvailable: true, sortOrder: 1 },
          { id: "opt-lrg", name: "Large", priceDeltaKobo: 150000, isAvailable: true, sortOrder: 2 },
          { id: "opt-pty", name: "Party Bowl", priceDeltaKobo: 400000, isAvailable: true, sortOrder: 3 },
        ],
      },
      {
        id: "grp-protein",
        name: "Protein Choice",
        slug: "protein-choice",
        isRequired: true,
        maxSelections: 1,
        sortOrder: 2,
        options: [
          { id: "opt-chk", name: "Peppered Chicken", priceDeltaKobo: 0, isAvailable: true, sortOrder: 1 },
          { id: "opt-trk", name: "Grilled Turkey", priceDeltaKobo: 200000, isAvailable: true, sortOrder: 2 },
          { id: "opt-fsh", name: "Titus Fish", priceDeltaKobo: 150000, isAvailable: true, sortOrder: 3 },
        ],
      },
    ],
  },
  {
    id: "demo-egusi",
    categoryId: "cat-soups",
    category: { id: "cat-soups", name: "Soups & Swallows", slug: "soups-swallows" },
    name: "Special Melon Egusi Soup",
    description:
      "Rich toasted ground melon seed soup simmered with bitterleaf, ugwu greens, stockfish, and crayfish.",
    slug: "egusi-soup-swallow",
    basePriceKobo: 620000,
    imageUrl: "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=900&q=80",
    spiceLevel: "MEDIUM",
    dietaryTags: ["gluten-free", "signature"],
    prepTimeMins: 25,
    isAvailable: true,
    isFeatured: true,
    aliases: ["egusi", "egusi soup"],
    modifierGroups: [
      {
        id: "grp-swallow",
        name: "Swallow Pairing",
        slug: "swallow-choice",
        isRequired: true,
        maxSelections: 1,
        sortOrder: 1,
        options: [
          { id: "opt-py", name: "Pounded Yam", priceDeltaKobo: 0, isAvailable: true, sortOrder: 1 },
          { id: "opt-eba", name: "Eba (Yellow Garri)", priceDeltaKobo: 0, isAvailable: true, sortOrder: 2 },
          { id: "opt-amala", name: "Amala", priceDeltaKobo: 0, isAvailable: true, sortOrder: 3 },
        ],
      },
    ],
  },
  {
    id: "demo-croaker",
    categoryId: "cat-grill",
    category: { id: "cat-grill", name: "Grilled & Suya", slug: "grilled-suya" },
    name: "Whole Charcoal Croaker & Bole",
    slug: "charcoal-grilled-croaker-bole",
    description:
      "Fresh whole Atlantic croaker marinated in ginger-scotch bonnet glaze, flame-grilled and served with roasted ripe plantain.",
    basePriceKobo: 1250000,
    imageUrl: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=900&q=80",
    spiceLevel: "HOT",
    dietaryTags: ["pescatarian", "gluten-free", "signature"],
    prepTimeMins: 35,
    isAvailable: true,
    isFeatured: true,
    aliases: ["croaker", "grilled fish", "bole"],
    modifierGroups: [],
  },
  {
    id: "demo-suya",
    categoryId: "cat-grill",
    category: { id: "cat-grill", name: "Grilled & Suya", slug: "grilled-suya" },
    name: "Savora Yaji Beef Suya Skewers",
    slug: "savora-yaji-beef-suya",
    description:
      "Thinly sliced prime sirloin rubbed in house-toasted kuli-kuli peanut spice, grilled over open embers with crisp red onions.",
    basePriceKobo: 520000,
    imageUrl: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80",
    spiceLevel: "HOT",
    dietaryTags: ["halal", "high-protein"],
    prepTimeMins: 20,
    isAvailable: true,
    isFeatured: true,
    aliases: ["suya", "beef suya"],
    modifierGroups: [],
  },
  {
    id: "demo-smallchops",
    categoryId: "cat-chops",
    category: { id: "cat-chops", name: "Small Chops", slug: "small-chops" },
    name: "Lagos Owambe Small Chops Platter",
    slug: "lagos-owambe-small-chops-box",
    description:
      "6 warm puff-puff, 2 crispy beef samosas, 2 vegetable spring rolls, 2 chicken lollipops, and spicy peppered gizzard.",
    basePriceKobo: 550000,
    imageUrl: "https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?auto=format&fit=crop&w=900&q=80",
    spiceLevel: "MILD",
    dietaryTags: ["signature"],
    prepTimeMins: 18,
    isAvailable: true,
    isFeatured: true,
    aliases: ["small chops", "puff puff"],
    modifierGroups: [],
  },
  {
    id: "demo-zobo",
    categoryId: "cat-drinks",
    category: { id: "cat-drinks", name: "Drinks & Zobo", slug: "drinks" },
    name: "House Spiced Pineapple Zobo (750ml)",
    slug: "spiced-pineapple-zobo-bottle",
    description:
      "Chilled hibiscus petals steeped fresh with crushed pineapple, ginger root, cloves, and citrus peel.",
    basePriceKobo: 200000,
    imageUrl: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=80",
    spiceLevel: "NONE",
    dietaryTags: ["vegan", "vegetarian", "gluten-free"],
    prepTimeMins: 5,
    isAvailable: true,
    isFeatured: false,
    aliases: ["zobo", "hibiscus"],
    modifierGroups: [],
  },
];

export async function loadStorefrontBootstrapData(): Promise<StorefrontBootstrapData> {
  try {
    const [catalog, deliveryZones] = await Promise.all([
      listMenuCatalog({ includeUnavailable: "true" }),
      listActiveDeliveryZones(),
    ]);

    if (catalog.items.length === 0) {
      return {
        categories: FALLBACK_CATEGORIES,
        items: FALLBACK_ITEMS,
        deliveryZones: deliveryZones.length > 0 ? deliveryZones : FALLBACK_ZONES,
        isDatabaseConnected: true,
      };
    }

    return {
      categories: catalog.categories,
      items: catalog.items,
      deliveryZones,
      isDatabaseConnected: true,
    };
  } catch {
    return {
      categories: FALLBACK_CATEGORIES,
      items: FALLBACK_ITEMS,
      deliveryZones: FALLBACK_ZONES,
      isDatabaseConnected: false,
    };
  }
}
