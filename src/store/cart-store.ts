"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { brandConfig, type SupportedCurrency } from "@/config/brand";
import type {
  CartItem,
  CartModifierSelection,
  StoreMenuItem,
} from "@/types/storefront";

export interface VoiceMutationResult {
  cartItemId: string;
  itemName: string;
  lineTotalKobo: number;
  cartSubtotalKobo: number;
}

interface CartState {
  items: CartItem[];
  catalogCache: StoreMenuItem[];
  currency: SupportedCurrency;
  isCartOpen: boolean;
  isCheckoutOpen: boolean;
  isReservationOpen: boolean;
  activeModifierDish: StoreMenuItem | null;
  highlightedMenuItemId: string | null;
  lastVoiceOrderCode: string | null;
  lastCartPulseAt: number;
  channelSource: "WEB_DIRECT" | "VOICE_AI" | "HYBRID";

  setCatalogCache: (items: StoreMenuItem[]) => void;
  setCurrency: (currency: SupportedCurrency) => void;
  toggleCurrency: () => void;
  openCart: () => void;
  closeCart: () => void;
  openCheckout: () => void;
  closeCheckout: () => void;
  openReservation: () => void;
  closeReservation: () => void;
  openModifierModal: (dish: StoreMenuItem | null) => void;
  setHighlightedMenuItem: (menuItemId: string | null) => void;
  setLastVoiceOrderCode: (orderCode: string | null) => void;

  addItem: (params: {
    dish: StoreMenuItem;
    quantity: number;
    selectedModifiers: CartModifierSelection[];
    specialNote?: string;
    source?: "WEB_DIRECT" | "VOICE_AI";
  }) => CartItem;

  addItemById: (params: {
    menuItemId: string;
    quantity: number;
    selectedModifierIds?: string[];
    specialNote?: string;
  }) => Promise<VoiceMutationResult>;

  updateItemFromVoice: (params: {
    cartItemId: string;
    quantity?: number;
    replaceModifierIds?: string[];
  }) => Promise<VoiceMutationResult>;

  updateQuantity: (cartItemId: string, quantity: number) => void;
  removeItem: (cartItemId: string) => string | null;
  clearCart: () => void;

  getItemCount: () => number;
  getSubtotalKobo: () => number;
  getVoiceSummary: () => {
    subtotalKobo: number;
    estimatedVatKobo: number;
    items: Array<{
      cartItemId: string;
      menuItemId: string;
      name: string;
      quantity: number;
      unitPriceKobo: number;
      lineTotalKobo: number;
      modifiers: string[];
      specialNote?: string;
    }>;
  };
}

function computeUnitPriceKobo(item: CartItem): number {
  const delta = item.selectedModifiers.reduce(
    (sum, mod) => sum + mod.priceDeltaKobo,
    0
  );
  return item.basePriceKobo + delta;
}

function buildSignature(
  menuItemId: string,
  modifiers: CartModifierSelection[],
  specialNote?: string
): string {
  const modIds = modifiers
    .map((m) => m.id)
    .sort()
    .join(",");
  return `${menuItemId}::${modIds}::${(specialNote ?? "").trim().toLowerCase()}`;
}

async function resolveDishFromCatalogOrApi(
  menuItemId: string,
  cache: StoreMenuItem[]
): Promise<StoreMenuItem | null> {
  const cached = cache.find((item) => item.id === menuItemId);
  if (cached) return cached;

  const res = await fetch("/api/menu");
  if (!res.ok) return null;
  const data = (await res.json()) as { ok: boolean; items?: StoreMenuItem[] };
  if (!data.ok || !data.items) return null;

  useCartStore.getState().setCatalogCache(data.items);
  return data.items.find((item) => item.id === menuItemId) ?? null;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      catalogCache: [],
      currency: "NGN",
      isCartOpen: false,
      isCheckoutOpen: false,
      isReservationOpen: false,
      activeModifierDish: null,
      highlightedMenuItemId: null,
      lastVoiceOrderCode: null,
      lastCartPulseAt: 0,
      channelSource: "WEB_DIRECT",

      setCatalogCache: (items) => set({ catalogCache: items }),
      setCurrency: (currency) => set({ currency }),
      toggleCurrency: () =>
        set((state) => ({
          currency: state.currency === "NGN" ? "USD" : "NGN",
        })),
      openCart: () => set({ isCartOpen: true }),
      closeCart: () => set({ isCartOpen: false }),
      openCheckout: () => set({ isCheckoutOpen: true, isCartOpen: false }),
      closeCheckout: () => set({ isCheckoutOpen: false }),
      openReservation: () => set({ isReservationOpen: true }),
      closeReservation: () => set({ isReservationOpen: false }),
      openModifierModal: (dish) => set({ activeModifierDish: dish }),
      setHighlightedMenuItem: (menuItemId) =>
        set({ highlightedMenuItemId: menuItemId }),
      setLastVoiceOrderCode: (orderCode) =>
        set({ lastVoiceOrderCode: orderCode }),

      addItem: ({
        dish,
        quantity,
        selectedModifiers,
        specialNote,
        source = "WEB_DIRECT",
      }) => {
        const signature = buildSignature(
          dish.id,
          selectedModifiers,
          specialNote
        );
        let addedOrUpdated: CartItem | null = null;

        set((state) => {
          const existingIndex = state.items.findIndex(
            (i) =>
              buildSignature(
                i.menuItemId,
                i.selectedModifiers,
                i.specialNote
              ) === signature
          );

          const nextChannel =
            state.items.length === 0
              ? source
              : state.channelSource === source
                ? source
                : "HYBRID";

          if (existingIndex >= 0) {
            const nextItems = [...state.items];
            const existing = nextItems[existingIndex];
            const updated: CartItem = {
              ...existing,
              quantity: Math.min(50, existing.quantity + quantity),
            };
            nextItems[existingIndex] = updated;
            addedOrUpdated = updated;
            return {
              items: nextItems,
              lastCartPulseAt: Date.now(),
              channelSource: nextChannel,
            };
          }

          const created: CartItem = {
            cartItemId: `ci_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            menuItemId: dish.id,
            name: dish.name,
            imageUrl: dish.imageUrl,
            basePriceKobo: dish.basePriceKobo,
            quantity: Math.min(50, Math.max(1, quantity)),
            selectedModifiers,
            specialNote: specialNote?.trim() || undefined,
          };
          addedOrUpdated = created;
          return {
            items: [...state.items, created],
            lastCartPulseAt: Date.now(),
            channelSource: nextChannel,
          };
        });

        return addedOrUpdated!;
      },

      addItemById: async ({
        menuItemId,
        quantity,
        selectedModifierIds = [],
        specialNote,
      }) => {
        const dish = await resolveDishFromCatalogOrApi(
          menuItemId,
          get().catalogCache
        );
        if (!dish || !dish.isAvailable) {
          throw new Error(`Dish ${menuItemId} is currently unavailable.`);
        }

        const optionMap = new Map(
          dish.modifierGroups.flatMap((g) =>
            g.options.map((opt) => [opt.id, opt] as const)
          )
        );

        const resolvedModifiers: CartModifierSelection[] = selectedModifierIds
          .map((id) => optionMap.get(id))
          .filter((opt): opt is NonNullable<typeof opt> => Boolean(opt))
          .map((opt) => ({
            id: opt.id,
            name: opt.name,
            priceDeltaKobo: opt.priceDeltaKobo,
          }));

        const item = get().addItem({
          dish,
          quantity,
          selectedModifiers: resolvedModifiers,
          specialNote,
          source: "VOICE_AI",
        });

        const lineTotalKobo = computeUnitPriceKobo(item) * item.quantity;
        return {
          cartItemId: item.cartItemId,
          itemName: item.name,
          lineTotalKobo,
          cartSubtotalKobo: get().getSubtotalKobo(),
        };
      },

      updateItemFromVoice: async ({
        cartItemId,
        quantity,
        replaceModifierIds,
      }) => {
        const current = get().items.find((i) => i.cartItemId === cartItemId);
        if (!current) {
          throw new Error(`Cart item ${cartItemId} was not found.`);
        }

        let nextModifiers = current.selectedModifiers;
        if (replaceModifierIds) {
          const dish = await resolveDishFromCatalogOrApi(
            current.menuItemId,
            get().catalogCache
          );
          if (dish) {
            const optionMap = new Map(
              dish.modifierGroups.flatMap((g) =>
                g.options.map((opt) => [opt.id, opt] as const)
              )
            );
            nextModifiers = replaceModifierIds
              .map((id) => optionMap.get(id))
              .filter((opt): opt is NonNullable<typeof opt> => Boolean(opt))
              .map((opt) => ({
                id: opt.id,
                name: opt.name,
                priceDeltaKobo: opt.priceDeltaKobo,
              }));
          }
        }

        const nextQuantity =
          quantity !== undefined
            ? Math.min(50, Math.max(1, quantity))
            : current.quantity;

        set((state) => ({
          items: state.items.map((item) =>
            item.cartItemId === cartItemId
              ? {
                  ...item,
                  quantity: nextQuantity,
                  selectedModifiers: nextModifiers,
                }
              : item
          ),
          lastCartPulseAt: Date.now(),
        }));

        const updated = get().items.find((i) => i.cartItemId === cartItemId)!;
        return {
          cartItemId: updated.cartItemId,
          itemName: updated.name,
          lineTotalKobo: computeUnitPriceKobo(updated) * updated.quantity,
          cartSubtotalKobo: get().getSubtotalKobo(),
        };
      },

      updateQuantity: (cartItemId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(cartItemId);
          return;
        }
        set((state) => ({
          items: state.items.map((item) =>
            item.cartItemId === cartItemId
              ? { ...item, quantity: Math.min(50, quantity) }
              : item
          ),
          lastCartPulseAt: Date.now(),
        }));
      },

      removeItem: (cartItemId) => {
        const target = get().items.find((i) => i.cartItemId === cartItemId);
        if (!target) return null;
        set((state) => ({
          items: state.items.filter((i) => i.cartItemId !== cartItemId),
          lastCartPulseAt: Date.now(),
        }));
        return target.name;
      },

      clearCart: () =>
        set({
          items: [],
          channelSource: "WEB_DIRECT",
          lastCartPulseAt: Date.now(),
        }),

      getItemCount: () =>
        get().items.reduce((sum, item) => sum + item.quantity, 0),

      getSubtotalKobo: () =>
        get().items.reduce(
          (sum, item) => sum + computeUnitPriceKobo(item) * item.quantity,
          0
        ),

      getVoiceSummary: () => {
        const items = get().items.map((item) => {
          const unitPriceKobo = computeUnitPriceKobo(item);
          return {
            cartItemId: item.cartItemId,
            menuItemId: item.menuItemId,
            name: item.name,
            quantity: item.quantity,
            unitPriceKobo,
            lineTotalKobo: unitPriceKobo * item.quantity,
            modifiers: item.selectedModifiers.map((m) => m.name),
            specialNote: item.specialNote,
          };
        });
        const subtotalKobo = items.reduce((s, i) => s + i.lineTotalKobo, 0);
        const estimatedVatKobo = Math.round(
          subtotalKobo * brandConfig.currency.vatRate
        );
        return { subtotalKobo, estimatedVatKobo, items };
      },
    }),
    {
      name: "savora-cart-v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        items: state.items,
        currency: state.currency,
        channelSource: state.channelSource,
      }),
    }
  )
);
