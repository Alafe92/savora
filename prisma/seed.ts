import crypto from "node:crypto";
import {
  BookingChannel,
  FulfillmentType,
  OrderChannel,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  ReservationStatus,
  SeatingPreference,
  SpiceLevel,
  UserRole,
  VoiceOutcome,
} from "@prisma/client";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function main() {
  console.log("Seeding Savora database...");

  // 1. Seed Staff Users (Admin & Kitchen Display System)
  const adminEmail = process.env.ADMIN_SEED_EMAIL ?? "admin@savora.ng";
  const adminPass = process.env.ADMIN_SEED_PASSWORD ?? "ChangeMeAdmin123!";
  const kitchenEmail = process.env.KITCHEN_SEED_EMAIL ?? "kitchen@savora.ng";
  const kitchenPass = process.env.KITCHEN_SEED_PASSWORD ?? "ChangeMeKitchen123!";

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: "Savora Admin", role: UserRole.ADMIN, isActive: true },
    create: {
      email: adminEmail,
      name: "Savora Admin",
      passwordHash: hashPassword(adminPass),
      role: UserRole.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: kitchenEmail },
    update: { name: "Lekki Flagship Kitchen", role: UserRole.KITCHEN, isActive: true },
    create: {
      email: kitchenEmail,
      name: "Lekki Flagship Kitchen",
      passwordHash: hashPassword(kitchenPass),
      role: UserRole.KITCHEN,
    },
  });

  // 2. Seed Categories (matching voice contract slugs)
  const categoryDefinitions = [
    {
      name: "Rice Dishes",
      slug: "rice-dishes",
      description: "Smoky party firewood Jollof, native Ofada, and savory coconut rice.",
      sortOrder: 1,
    },
    {
      name: "Soups & Swallows",
      slug: "soups-swallows",
      description: "Slow-simmered traditional Nigerian soups paired with silky swallows.",
      sortOrder: 2,
    },
    {
      name: "Grilled & Suya",
      slug: "grilled-suya",
      description: "Charcoal-grilled croaker, Yaji-dusted beef suya, and peppered meats.",
      sortOrder: 3,
    },
    {
      name: "Platters & Sides",
      slug: "sides",
      description: "Sweet caramelized dodo, steamed moi-moi, yam porridge, and crisp salads.",
      sortOrder: 4,
    },
    {
      name: "Small Chops",
      slug: "small-chops",
      description: "Golden puff-puff, meat pies, spring rolls, samosas, and gizzdodo bites.",
      sortOrder: 5,
    },
    {
      name: "Family Combos",
      slug: "combos",
      description: "Generous sharing trays built for Sunday family feasts and Lagos gatherings.",
      sortOrder: 6,
    },
    {
      name: "Drinks & Zobo",
      slug: "drinks",
      description: "House-brewed spiced hibiscus zobo, classic Chapman, and chilled refreshers.",
      sortOrder: 7,
    },
  ];

  const categories: Record<string, string> = {};
  for (const cat of categoryDefinitions) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
      create: cat,
    });
    categories[cat.slug] = saved.id;
  }

  // 3. Seed Reusable Modifier Groups & Options
  const modifierGroupDefs = [
    {
      slug: "portion-size",
      name: "Portion Size",
      isRequired: true,
      maxSelections: 1,
      sortOrder: 1,
      options: [
        { name: "Regular", priceDeltaKobo: 0, sortOrder: 1 },
        { name: "Large", priceDeltaKobo: 150000, sortOrder: 2 },
        { name: "Party Bowl", priceDeltaKobo: 400000, sortOrder: 3 },
      ],
    },
    {
      slug: "protein-choice",
      name: "Protein Choice",
      isRequired: true,
      maxSelections: 1,
      sortOrder: 2,
      options: [
        { name: "Peppered Chicken", priceDeltaKobo: 0, sortOrder: 1 },
        { name: "Beef", priceDeltaKobo: 120000, sortOrder: 2 },
        { name: "Titus Fish", priceDeltaKobo: 150000, sortOrder: 3 },
        { name: "Grilled Turkey", priceDeltaKobo: 200000, sortOrder: 4 },
        { name: "Assorted Meat", priceDeltaKobo: 250000, sortOrder: 5 },
        { name: "Grilled Croaker", priceDeltaKobo: 550000, sortOrder: 6 },
      ],
    },
    {
      slug: "swallow-choice",
      name: "Swallow Pairing",
      isRequired: true,
      maxSelections: 1,
      sortOrder: 3,
      options: [
        { name: "Pounded Yam", priceDeltaKobo: 0, sortOrder: 1 },
        { name: "Eba (Yellow Garri)", priceDeltaKobo: 0, sortOrder: 2 },
        { name: "Amala", priceDeltaKobo: 0, sortOrder: 3 },
        { name: "Semovita", priceDeltaKobo: 0, sortOrder: 4 },
        { name: "Oat / Wheat Swallow", priceDeltaKobo: 50000, sortOrder: 5 },
      ],
    },
    {
      slug: "extras-sides",
      name: "Extras & Sides",
      isRequired: false,
      maxSelections: 4,
      sortOrder: 4,
      options: [
        { name: "Fried Plantain (Dodo)", priceDeltaKobo: 120000, sortOrder: 1 },
        { name: "Creamy Coleslaw", priceDeltaKobo: 80000, sortOrder: 2 },
        { name: "Steamed Moi-Moi", priceDeltaKobo: 150000, sortOrder: 3 },
        { name: "Fresh Garden Salad", priceDeltaKobo: 100000, sortOrder: 4 },
        { name: "Extra Ata Din-Din Sauce", priceDeltaKobo: 60000, sortOrder: 5 },
      ],
    },
    {
      slug: "chilled-drinks",
      name: "Add a Chilled Drink",
      isRequired: false,
      maxSelections: 3,
      sortOrder: 5,
      options: [
        { name: "Chilled Spiced Zobo (500ml)", priceDeltaKobo: 150000, sortOrder: 1 },
        { name: "Classic Nigerian Chapman", priceDeltaKobo: 250000, sortOrder: 2 },
        { name: "Maltina", priceDeltaKobo: 100000, sortOrder: 3 },
        { name: "Coca-Cola", priceDeltaKobo: 80000, sortOrder: 4 },
        { name: "Eva Bottled Water", priceDeltaKobo: 50000, sortOrder: 5 },
      ],
    },
  ];

  const groupIds: Record<string, string> = {};
  const optionLookup: Record<string, string> = {};

  for (const grp of modifierGroupDefs) {
    const savedGroup = await prisma.modifierGroup.upsert({
      where: { slug: grp.slug },
      update: {
        name: grp.name,
        isRequired: grp.isRequired,
        maxSelections: grp.maxSelections,
        sortOrder: grp.sortOrder,
      },
      create: {
        slug: grp.slug,
        name: grp.name,
        isRequired: grp.isRequired,
        maxSelections: grp.maxSelections,
        sortOrder: grp.sortOrder,
      },
    });
    groupIds[grp.slug] = savedGroup.id;

    // Clear and re-seed options cleanly to keep IDs deterministic per run
    const existingOpts = await prisma.modifierOption.findMany({
      where: { modifierGroupId: savedGroup.id },
    });
    const existingByName = new Map(existingOpts.map((o) => [o.name, o]));

    for (const opt of grp.options) {
      const existing = existingByName.get(opt.name);
      if (existing) {
        const updated = await prisma.modifierOption.update({
          where: { id: existing.id },
          data: {
            priceDeltaKobo: opt.priceDeltaKobo,
            sortOrder: opt.sortOrder,
            isAvailable: true,
          },
        });
        optionLookup[`${grp.slug}:${opt.name}`] = updated.id;
      } else {
        const created = await prisma.modifierOption.create({
          data: {
            modifierGroupId: savedGroup.id,
            name: opt.name,
            priceDeltaKobo: opt.priceDeltaKobo,
            sortOrder: opt.sortOrder,
            isAvailable: true,
          },
        });
        optionLookup[`${grp.slug}:${opt.name}`] = created.id;
      }
    }
  }

  // 4. Seed 20 Authentic Nigerian Menu Items
  const menuItemsData = [
    // Rice Dishes
    {
      slug: "smoky-firewood-party-jollof",
      categorySlug: "rice-dishes",
      name: "Smoky Firewood Party Jollof",
      description:
        "Signature Lagos-style long-grain parboiled rice slow-cooked over hardwood smoke in rich roasted tomato, tatase, and thyme reduction.",
      basePriceKobo: 450000,
      imageUrl: "https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MEDIUM,
      dietaryTags: ["halal", "signature"],
      prepTimeMins: 20,
      isAvailable: true,
      isFeatured: true,
      aliases: ["party jollof", "smoky jollof", "jollof rice", "jollof"],
      groupSlugs: ["portion-size", "protein-choice", "extras-sides", "chilled-drinks"],
    },
    {
      slug: "ofada-rice-ayamase-stew",
      categorySlug: "rice-dishes",
      name: "Ofada Rice & Ayamase Designer Stew",
      description:
        "Unpolished aromatic Ogun Ofada rice served in banana leaf with spicy bleached palm oil green pepper stew, boiled egg, and assorted beef.",
      basePriceKobo: 580000,
      imageUrl: "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.HOT,
      dietaryTags: ["gluten-free", "signature"],
      prepTimeMins: 25,
      isAvailable: true,
      isFeatured: true,
      aliases: ["ofada", "ayamase", "designer stew", "native rice"],
      groupSlugs: ["portion-size", "extras-sides", "chilled-drinks"],
    },
    {
      slug: "coconut-herb-fried-rice",
      categorySlug: "rice-dishes",
      name: "Coconut & Sweetcorn Fried Rice",
      description:
        "Fragrant basmati rice wok-tossed in fresh coconut milk, sweetcorn, green peas, diced liver, and caramelized shallots.",
      basePriceKobo: 480000,
      imageUrl: "https://images.unsplash.com/photo-1596560548464-f010549b84d7?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MILD,
      dietaryTags: ["halal"],
      prepTimeMins: 20,
      isAvailable: true,
      isFeatured: false,
      aliases: ["fried rice", "coconut rice", "nigerian fried rice"],
      groupSlugs: ["portion-size", "protein-choice", "extras-sides", "chilled-drinks"],
    },
    {
      slug: "native-palm-oil-jollof",
      categorySlug: "rice-dishes",
      name: "Iwuk Edesi (Native Palm Oil Rice)",
      description:
        "Traditional smoky palm oil rice infused with scent leaf, crayfish, smoked catfish, stockfish, and dried prawns.",
      basePriceKobo: 550000,
      imageUrl: "https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MEDIUM,
      dietaryTags: ["dairy-free", "pescatarian-option"],
      prepTimeMins: 25,
      isAvailable: true,
      isFeatured: false,
      aliases: ["native jollof", "palm oil rice", "concoction rice", "iwuk edesi"],
      groupSlugs: ["portion-size", "extras-sides", "chilled-drinks"],
    },

    // Soups & Swallows
    {
      slug: "egusi-soup-swallow",
      categorySlug: "soups-swallows",
      name: "Special Melon Egusi Soup",
      description:
        "Rich toasted ground melon seed soup simmered with bitterleaf, ugwu greens, stockfish, and crayfish. Includes your choice of protein & swallow.",
      basePriceKobo: 620000,
      imageUrl: "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MEDIUM,
      dietaryTags: ["gluten-free", "signature"],
      prepTimeMins: 25,
      isAvailable: true,
      isFeatured: true,
      aliases: ["egusi", "egusi soup", "melon soup", "pounded yam and egusi"],
      groupSlugs: ["swallow-choice", "protein-choice", "chilled-drinks"],
    },
    {
      slug: "efo-riro-spinach-stew",
      categorySlug: "soups-swallows",
      name: "Yoruba Efo Riro (Rich Vegetable Soup)",
      description:
        "Vibrant shoko greens folded into locust bean (iru), smoked mackerel, and roasted red pepper sauce.",
      basePriceKobo: 600000,
      imageUrl: "https://images.unsplash.com/photo-1511690743698-d9d85f2fbf38?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MEDIUM,
      dietaryTags: ["gluten-free", "high-protein"],
      prepTimeMins: 22,
      isAvailable: true,
      isFeatured: false,
      aliases: ["efo riro", "efo", "vegetable soup", "spinach stew"],
      groupSlugs: ["swallow-choice", "protein-choice", "chilled-drinks"],
    },
    {
      slug: "amala-ewedu-gbegiri-abula",
      categorySlug: "soups-swallows",
      name: "Classic Ibadan Abula (Amala, Gbegiri & Ewedu)",
      description:
        "Silky yam-flour amala served with velvety honey-bean gbegiri, fresh ewedu jute soup, and slow-braised buka stew.",
      basePriceKobo: 590000,
      imageUrl: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MEDIUM,
      dietaryTags: ["signature"],
      prepTimeMins: 25,
      isAvailable: true,
      isFeatured: true,
      aliases: ["amala", "abula", "ewedu", "gbegiri", "amala and ewedu"],
      groupSlugs: ["protein-choice", "chilled-drinks"],
    },
    {
      slug: "afang-soup-periwinkle",
      categorySlug: "soups-swallows",
      name: "Calabar Afang Soup",
      description:
        "Finely pounded wild okazi leaves and waterleaf enriched with palm oil, periwinkle, stockfish, and tender beef.",
      basePriceKobo: 680000,
      imageUrl: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MILD,
      dietaryTags: ["gluten-free"],
      prepTimeMins: 30,
      isAvailable: true,
      isFeatured: false,
      aliases: ["afang", "afang soup", "calabar soup"],
      groupSlugs: ["swallow-choice", "protein-choice", "chilled-drinks"],
    },
    {
      slug: "seafood-okra-soup",
      categorySlug: "soups-swallows",
      name: "Lagos Fisherman Seafood Okra",
      description:
        "Fresh chopped okra teeming with jumbo tiger prawns, calamari, crabs, and roasted croaker chunks.",
      basePriceKobo: 890000,
      imageUrl: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MEDIUM,
      dietaryTags: ["pescatarian", "gluten-free"],
      prepTimeMins: 30,
      isAvailable: true,
      isFeatured: false,
      aliases: ["seafood okra", "okro", "okra soup", "fisherman soup"],
      groupSlugs: ["swallow-choice", "chilled-drinks"],
    },

    // Grilled & Suya
    {
      slug: "charcoal-grilled-croaker-bole",
      categorySlug: "grilled-suya",
      name: "Whole Charcoal Croaker & Bole",
      description:
        "Fresh whole Atlantic croaker marinated in ginger-scotch bonnet glaze, flame-grilled and served with roasted ripe plantain and pepper sauce.",
      basePriceKobo: 1250000,
      imageUrl: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.HOT,
      dietaryTags: ["pescatarian", "gluten-free", "signature"],
      prepTimeMins: 35,
      isAvailable: true,
      isFeatured: true,
      aliases: ["grilled fish", "croaker", "bole and fish", "point and kill"],
      groupSlugs: ["extras-sides", "chilled-drinks"],
    },
    {
      slug: "savora-yaji-beef-suya",
      categorySlug: "grilled-suya",
      name: "Savora Yaji Beef Suya Skewers",
      description:
        "Thinly sliced prime sirloin rubbed in house-toasted kuli-kuli peanut spice, grilled over open embers with crisp red onions & cabbage.",
      basePriceKobo: 520000,
      imageUrl: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.HOT,
      dietaryTags: ["halal", "high-protein"],
      prepTimeMins: 20,
      isAvailable: true,
      isFeatured: true,
      aliases: ["suya", "beef suya", "tsire", "yaji beef"],
      groupSlugs: ["portion-size", "extras-sides", "chilled-drinks"],
    },
    {
      slug: "peppered-asun-goat-meat",
      categorySlug: "grilled-suya",
      name: "Spicy Smoked Asun (Peppered Goat Meat)",
      description:
        "Char-roasted bite-sized goat meat wok-seared in habanero, sweet bell peppers, and aromatic caramelized onions.",
      basePriceKobo: 650000,
      imageUrl: "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.HOT,
      dietaryTags: ["halal", "gluten-free"],
      prepTimeMins: 22,
      isAvailable: true,
      isFeatured: false,
      aliases: ["asun", "peppered goat", "goat meat"],
      groupSlugs: ["portion-size", "extras-sides", "chilled-drinks"],
    },
    {
      slug: "honey-suya-grilled-turkey",
      categorySlug: "grilled-suya",
      name: "Suya-Glazed Grilled Turkey Wings",
      description:
        "Jumbo turkey wings slow-roasted and finished over charcoal with honey-yaji glaze and spicy pepper dip.",
      basePriceKobo: 680000,
      imageUrl: "https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MEDIUM,
      dietaryTags: ["halal"],
      prepTimeMins: 25,
      isAvailable: true,
      isFeatured: false,
      aliases: ["turkey", "grilled turkey", "peppered turkey"],
      groupSlugs: ["extras-sides", "chilled-drinks"],
    },

    // Platters & Sides
    {
      slug: "asaro-yam-porridge",
      categorySlug: "sides",
      name: "Asaro (Rich Nigerian Yam Porridge)",
      description:
        "Velvety Puna yam cubes simmered in red palm oil tomato-pepper broth with smoked dry fish and fresh scent leaf.",
      basePriceKobo: 420000,
      imageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MILD,
      dietaryTags: ["gluten-free"],
      prepTimeMins: 25,
      isAvailable: true,
      isFeatured: false,
      aliases: ["yam porridge", "asaro", "pottage"],
      groupSlugs: ["protein-choice", "extras-sides", "chilled-drinks"],
    },
    {
      slug: "sweet-fried-plantain-dodo",
      categorySlug: "sides",
      name: "Golden Fried Plantain (Dodo) & Pepper Dip",
      description:
        "Ripe sweet plantains sliced on the bias and fried to caramelized golden perfection, served with Savora ata din-din.",
      basePriceKobo: 180000,
      imageUrl: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.NONE,
      dietaryTags: ["vegan", "vegetarian", "gluten-free"],
      prepTimeMins: 12,
      isAvailable: true,
      isFeatured: false,
      aliases: ["dodo", "plantain", "fried plantain", "kelewele"],
      groupSlugs: ["chilled-drinks"],
    },

    // Small Chops
    {
      slug: "lagos-owambe-small-chops-box",
      categorySlug: "small-chops",
      name: "Lagos Owambe Small Chops Platter",
      description:
        "6 warm puff-puff, 2 crispy beef samosas, 2 vegetable spring rolls, 2 chicken lollipops, and spicy peppered gizzard.",
      basePriceKobo: 550000,
      imageUrl: "https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MILD,
      dietaryTags: ["signature"],
      prepTimeMins: 18,
      isAvailable: true,
      isFeatured: true,
      aliases: ["small chops", "puff puff", "samosa", "owambe box"],
      groupSlugs: ["extras-sides", "chilled-drinks"],
    },
    {
      slug: "spicy-gizdodo-skillet",
      categorySlug: "small-chops",
      name: "Peppered Gizdodo Skillet",
      description:
        "Braised tender chicken gizzard tossed with sweet fried plantain cubes in vibrant bell pepper and habanero glaze.",
      basePriceKobo: 490000,
      imageUrl: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.HOT,
      dietaryTags: ["gluten-free", "halal"],
      prepTimeMins: 20,
      isAvailable: true,
      isFeatured: false,
      aliases: ["gizdodo", "gizzard and dodo", "peppered gizzard"],
      groupSlugs: ["extras-sides", "chilled-drinks"],
    },

    // Family Combos
    {
      slug: "savora-sunday-feast-tray",
      categorySlug: "combos",
      name: "Savora Family Feast (Serves 4)",
      description:
        "Party-sized Firewood Jollof & Fried Rice, 4 Peppered Chicken quarters, 2 Grilled Turkey wings, generous Dodo, Moi-Moi, Coleslaw, and 1.5L Zobo.",
      basePriceKobo: 2450000,
      imageUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.MEDIUM,
      dietaryTags: ["halal", "signature"],
      prepTimeMins: 35,
      isAvailable: true,
      isFeatured: true,
      aliases: ["family combo", "sunday feast", "party tray", "combo"],
      groupSlugs: ["chilled-drinks"],
    },

    // Drinks & Zobo
    {
      slug: "spiced-pineapple-zobo-bottle",
      categorySlug: "drinks",
      name: "House Spiced Pineapple Zobo (750ml)",
      description:
        "Chilled hibiscus petals steeped fresh with crushed pineapple, ginger root, cloves, and citrus peel. Zero refined sugar.",
      basePriceKobo: 200000,
      imageUrl: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.NONE,
      dietaryTags: ["vegan", "vegetarian", "gluten-free"],
      prepTimeMins: 5,
      isAvailable: true,
      isFeatured: false,
      aliases: ["zobo", "hibiscus", "sobo"],
      groupSlugs: [],
    },
    {
      slug: "lekki-sunset-chapman",
      categorySlug: "drinks",
      name: "Lekki Sunset Nigerian Chapman",
      description:
        "Sparkling classic Lagos mocktail layered with citrus, grenadine, aromatic bitters, fresh cucumber ribbons, and lemon wheel.",
      basePriceKobo: 280000,
      imageUrl: "https://images.unsplash.com/photo-1536935338788-846bb9981813?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.NONE,
      dietaryTags: ["vegan", "vegetarian"],
      prepTimeMins: 5,
      isAvailable: true,
      isFeatured: false,
      aliases: ["chapman", "mocktail"],
      groupSlugs: [],
    },
    {
      slug: "fresh-palm-wine-carafe",
      categorySlug: "drinks",
      name: "Fresh Tapped Palm Wine Carafe",
      description:
        "Seasonal sweet natural palm sap tapped daily. Currently resting until the weekend harvest.",
      basePriceKobo: 350000,
      imageUrl: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=900&q=80",
      spiceLevel: SpiceLevel.NONE,
      dietaryTags: ["vegan", "vegetarian", "gluten-free"],
      prepTimeMins: 5,
      isAvailable: false, // Intentional 86 example to demonstrate live out-of-stock protection
      isFeatured: false,
      aliases: ["palm wine", "palmy"],
      groupSlugs: [],
    },
  ];

  const menuItemBySlug: Record<string, { id: string; name: string; basePriceKobo: number }> = {};

  for (const item of menuItemsData) {
    const saved = await prisma.menuItem.upsert({
      where: { slug: item.slug },
      update: {
        categoryId: categories[item.categorySlug],
        name: item.name,
        description: item.description,
        basePriceKobo: item.basePriceKobo,
        imageUrl: item.imageUrl,
        spiceLevel: item.spiceLevel,
        dietaryTags: item.dietaryTags,
        prepTimeMins: item.prepTimeMins,
        isAvailable: item.isAvailable,
        isFeatured: item.isFeatured,
        aliases: item.aliases,
        modifierGroups: {
          set: item.groupSlugs.map((slug) => ({ id: groupIds[slug] })),
        },
      },
      create: {
        categoryId: categories[item.categorySlug],
        name: item.name,
        slug: item.slug,
        description: item.description,
        basePriceKobo: item.basePriceKobo,
        imageUrl: item.imageUrl,
        spiceLevel: item.spiceLevel,
        dietaryTags: item.dietaryTags,
        prepTimeMins: item.prepTimeMins,
        isAvailable: item.isAvailable,
        isFeatured: item.isFeatured,
        aliases: item.aliases,
        modifierGroups: {
          connect: item.groupSlugs.map((slug) => ({ id: groupIds[slug] })),
        },
      },
    });
    menuItemBySlug[item.slug] = {
      id: saved.id,
      name: saved.name,
      basePriceKobo: saved.basePriceKobo,
    };
  }

  // 5. Seed 10 Lagos Delivery Zones
  const lagosZones = [
    { zoneName: "Lekki Phase 1", deliveryFeeKobo: 150000, estimatedMins: 25 },
    { zoneName: "Victoria Island", deliveryFeeKobo: 200000, estimatedMins: 30 },
    { zoneName: "Ikoyi", deliveryFeeKobo: 200000, estimatedMins: 30 },
    { zoneName: "Oniru / Lekki Right", deliveryFeeKobo: 180000, estimatedMins: 28 },
    { zoneName: "Chevron / Lekki Phase 2", deliveryFeeKobo: 250000, estimatedMins: 35 },
    { zoneName: "Ajah", deliveryFeeKobo: 300000, estimatedMins: 45 },
    { zoneName: "Yaba", deliveryFeeKobo: 280000, estimatedMins: 45 },
    { zoneName: "Surulere", deliveryFeeKobo: 300000, estimatedMins: 50 },
    { zoneName: "Gbagada", deliveryFeeKobo: 300000, estimatedMins: 45 },
    { zoneName: "Ikeja", deliveryFeeKobo: 350000, estimatedMins: 55 },
  ];

  const zoneByName: Record<string, { id: string; fee: number }> = {};
  for (const z of lagosZones) {
    const saved = await prisma.deliveryZone.upsert({
      where: { zoneName: z.zoneName },
      update: {
        state: "Lagos",
        deliveryFeeKobo: z.deliveryFeeKobo,
        estimatedMins: z.estimatedMins,
        isActive: true,
      },
      create: {
        state: "Lagos",
        zoneName: z.zoneName,
        deliveryFeeKobo: z.deliveryFeeKobo,
        estimatedMins: z.estimatedMins,
        isActive: true,
      },
    });
    zoneByName[z.zoneName] = { id: saved.id, fee: saved.deliveryFeeKobo };
  }

  // 6. Seed Sample Orders & Voice Call Logs (for KDS & Admin Analytics demo)
  const jollof = menuItemBySlug["smoky-firewood-party-jollof"];
  const croaker = menuItemBySlug["charcoal-grilled-croaker-bole"];
  const egusi = menuItemBySlug["egusi-soup-swallow"];
  const lekki = zoneByName["Lekki Phase 1"];
  const vi = zoneByName["Victoria Island"];

  const sampleVoiceOrder = await prisma.order.upsert({
    where: { orderCode: "SV-4821" },
    update: {},
    create: {
      orderCode: "SV-4821",
      channel: OrderChannel.VOICE_AI,
      fulfillmentType: FulfillmentType.DELIVERY,
      status: OrderStatus.PREPARING,
      customerName: "Tunde Bakare",
      customerPhone: "+2348034419920",
      customerEmail: "tunde.bakare@example.ng",
      deliveryZoneId: lekki.id,
      deliveryAddress: "24A Freedom Way, Lekki Phase 1, Lagos",
      scheduledFor: "ASAP",
      subtotalKobo: 1370000,
      deliveryFeeKobo: lekki.fee,
      vatKobo: Math.round(1370000 * 0.075),
      totalKobo: 1370000 + lekki.fee + Math.round(1370000 * 0.075),
      paymentMethod: PaymentMethod.PAYSTACK_ONLINE,
      paymentStatus: PaymentStatus.PAID,
      paystackRef: "SV-SEED-4821",
      specialInstructions: "Please ring the gate bell on arrival.",
      voiceSessionId: "vs_demo_4821",
      items: {
        create: [
          {
            menuItemId: jollof.id,
            itemNameSnapshot: jollof.name,
            quantity: 2,
            unitPriceKobo: 685000,
            lineTotalKobo: 1370000,
            modifiersJson: [
              {
                id: optionLookup["portion-size:Large"] ?? "opt-large",
                name: "Large",
                priceDeltaKobo: 150000,
              },
              {
                id: optionLookup["protein-choice:Peppered Chicken"] ?? "opt-chicken",
                name: "Peppered Chicken",
                priceDeltaKobo: 0,
              },
              {
                id: optionLookup["extras-sides:Fried Plantain (Dodo)"] ?? "opt-dodo",
                name: "Fried Plantain (Dodo)",
                priceDeltaKobo: 120000,
              },
            ],
            specialNote: "Extra smoky rice from the bottom if available",
          },
        ],
      },
    },
  });

  await prisma.order.upsert({
    where: { orderCode: "SV-4822" },
    update: {},
    create: {
      orderCode: "SV-4822",
      channel: OrderChannel.WEB_DIRECT,
      fulfillmentType: FulfillmentType.DELIVERY,
      status: OrderStatus.PENDING,
      customerName: "Amaka Okafor",
      customerPhone: "+2348120084511",
      deliveryZoneId: vi.id,
      deliveryAddress: "8 Adeola Odeku Street, Victoria Island, Lagos",
      scheduledFor: "ASAP",
      subtotalKobo: 1870000,
      deliveryFeeKobo: vi.fee,
      vatKobo: Math.round(1870000 * 0.075),
      totalKobo: 1870000 + vi.fee + Math.round(1870000 * 0.075),
      paymentMethod: PaymentMethod.PAY_ON_DELIVERY,
      paymentStatus: PaymentStatus.UNPAID,
      items: {
        create: [
          {
            menuItemId: croaker.id,
            itemNameSnapshot: croaker.name,
            quantity: 1,
            unitPriceKobo: 1250000,
            lineTotalKobo: 1250000,
            modifiersJson: [],
          },
          {
            menuItemId: egusi.id,
            itemNameSnapshot: egusi.name,
            quantity: 1,
            unitPriceKobo: 620000,
            lineTotalKobo: 620000,
            modifiersJson: [
              {
                id: optionLookup["swallow-choice:Pounded Yam"] ?? "opt-py",
                name: "Pounded Yam",
                priceDeltaKobo: 0,
              },
            ],
          },
        ],
      },
    },
  });

  await prisma.order.upsert({
    where: { orderCode: "SV-4820" },
    update: {},
    create: {
      orderCode: "SV-4820",
      channel: OrderChannel.VOICE_AI,
      fulfillmentType: FulfillmentType.PICKUP,
      status: OrderStatus.READY,
      customerName: "Chidi Nwachukwu",
      customerPhone: "+2348059921144",
      scheduledFor: "1:30 PM",
      subtotalKobo: 620000,
      deliveryFeeKobo: 0,
      vatKobo: Math.round(620000 * 0.075),
      totalKobo: 620000 + Math.round(620000 * 0.075),
      paymentMethod: PaymentMethod.PAY_AT_PICKUP,
      paymentStatus: PaymentStatus.UNPAID,
      voiceSessionId: "vs_demo_4820",
      items: {
        create: [
          {
            menuItemId: egusi.id,
            itemNameSnapshot: egusi.name,
            quantity: 1,
            unitPriceKobo: 620000,
            lineTotalKobo: 620000,
            modifiersJson: [
              {
                id: optionLookup["swallow-choice:Amala"] ?? "opt-amala",
                name: "Amala",
                priceDeltaKobo: 0,
              },
            ],
          },
        ],
      },
    },
  });

  // 7. Seed Sample Table Reservations
  const tonight = new Date();
  tonight.setHours(19, 30, 0, 0);

  await prisma.tableReservation.upsert({
    where: { reservationCode: "RES-2041" },
    update: {},
    create: {
      reservationCode: "RES-2041",
      customerName: "Kemi Adeyemi",
      customerPhone: "+2348091127788",
      customerEmail: "kemi.adeyemi@example.ng",
      partySize: 4,
      dateTime: tonight,
      seatingPreference: SeatingPreference.OUTDOOR_LOUNGE,
      specialOccasion: "Birthday Dinner",
      status: ReservationStatus.CONFIRMED,
      bookedVia: BookingChannel.VOICE_AI,
    },
  });

  await prisma.tableReservation.upsert({
    where: { reservationCode: "RES-2042" },
    update: {},
    create: {
      reservationCode: "RES-2042",
      customerName: "Damilola Ogunleye",
      customerPhone: "+2348183340099",
      partySize: 2,
      dateTime: new Date(tonight.getTime() + 60 * 60 * 1000),
      seatingPreference: SeatingPreference.INDOOR,
      status: ReservationStatus.CONFIRMED,
      bookedVia: BookingChannel.WEB,
    },
  });

  // 8. Seed Sample Voice Call Logs
  await prisma.voiceCallLog.upsert({
    where: { sessionId: "vs_demo_4821" },
    update: {},
    create: {
      sessionId: "vs_demo_4821",
      provider: "elevenlabs",
      durationSecs: 142,
      outcome: VoiceOutcome.ORDER_PLACED,
      convertedOrderId: sampleVoiceOrder.id,
      transcriptJson: [
        {
          role: "assistant",
          text: "Welcome to Savora! I'm your Savora ordering concierge. What can I prepare for you today?",
        },
        {
          role: "user",
          text: "Hi Savora, I want two plates of your smoky party Jollof with chicken and dodo, delivered to Lekki Phase 1.",
        },
        {
          role: "assistant",
          text: "Wonderful choice! Would you like Regular or Large portions for the two Jollof plates?",
        },
        {
          role: "user",
          text: "Make both Large, deliver to 24A Freedom Way, Lekki Phase 1. My name is Tunde Bakare.",
        },
      ],
      toolCallsJson: [
        { tool: "search_menu", args: { query: "party jollof" }, ok: true },
        { tool: "add_to_cart", args: { quantity: 2 }, ok: true },
        { tool: "check_delivery_zone", args: { locationQuery: "Lekki Phase 1" }, ok: true },
        { tool: "submit_order", args: { orderCode: "SV-4821" }, ok: true },
      ],
    },
  });

  await prisma.voiceCallLog.upsert({
    where: { sessionId: "vs_demo_inquiry_01" },
    update: {},
    create: {
      sessionId: "vs_demo_inquiry_01",
      provider: "openai-realtime",
      durationSecs: 58,
      outcome: VoiceOutcome.INQUIRY_ONLY,
      transcriptJson: [
        {
          role: "user",
          text: "Do you deliver to Abuja?",
        },
        {
          role: "assistant",
          text: "Right now we deliver across Lagos zones only, though we would love to prepare your meal for pickup at 15 Admiralty Way, Lekki Phase 1!",
        },
      ],
      toolCallsJson: [
        { tool: "check_delivery_zone", args: { locationQuery: "Abuja" }, ok: true },
      ],
    },
  });

  console.log("Seed completed successfully: 7 categories, 21 menu items, 5 modifier groups, 10 Lagos zones.");
}

main()
  .catch((error) => {
    console.error("Seed error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
