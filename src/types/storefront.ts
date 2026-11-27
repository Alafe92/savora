import type { SpiceLevel } from "@prisma/client";

export interface StoreCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
}

export interface StoreModifierOption {
  id: string;
  name: string;
  priceDeltaKobo: number;
  isAvailable: boolean;
  sortOrder: number;
}

export interface StoreModifierGroup {
  id: string;
  name: string;
  slug: string;
  isRequired: boolean;
  maxSelections: number;
  sortOrder: number;
  options: StoreModifierOption[];
}

export interface StoreMenuItem {
  id: string;
  categoryId: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  name: string;
  slug: string;
  description: string;
  basePriceKobo: number;
  imageUrl: string;
  spiceLevel: SpiceLevel;
  dietaryTags: string[];
  prepTimeMins: number;
  isAvailable: boolean;
  isFeatured: boolean;
  aliases: string[];
  modifierGroups: StoreModifierGroup[];
}

export interface StoreDeliveryZone {
  id: string;
  state: string;
  zoneName: string;
  deliveryFeeKobo: number;
  estimatedMins: number;
  isActive: boolean;
}

export interface CartModifierSelection {
  id: string;
  name: string;
  priceDeltaKobo: number;
}

export interface CartItem {
  cartItemId: string;
  menuItemId: string;
  name: string;
  imageUrl: string;
  basePriceKobo: number;
  quantity: number;
  selectedModifiers: CartModifierSelection[];
  specialNote?: string;
}

export interface ServerOrderQuote {
  subtotalKobo: number;
  discountKobo: number;
  appliedPromoCode: string | null;
  deliveryFeeKobo: number;
  vatKobo: number;
  totalKobo: number;
}
