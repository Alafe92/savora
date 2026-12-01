"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Flame, Info, Plus, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import type { SpiceLevel } from "@prisma/client";
import { cn, formatCurrency } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import { useVoiceStore } from "@/store/voice-store";
import type { StoreCategory, StoreMenuItem } from "@/types/storefront";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface MenuSectionProps {
  categories: StoreCategory[];
  items: StoreMenuItem[];
}

const SPICE_LABELS: Record<SpiceLevel, { label: string; color: string }> = {
  NONE: { label: "No Heat", color: "text-muted-foreground" },
  MILD: { label: "Mild", color: "text-brand-success" },
  MEDIUM: { label: "Medium", color: "text-brand-gold" },
  HOT: { label: "Pepper Hot", color: "text-destructive" },
};

export function MenuSection({ categories, items }: MenuSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [spiceFilter, setSpiceFilter] = useState<SpiceLevel | "ALL">("ALL");
  const [dietaryFilter, setDietaryFilter] = useState<string>("all");
  const [flippedCardId, setFlippedCardId] = useState<string | null>(null);

  const currency = useCartStore((s) => s.currency);
  const openModifierModal = useCartStore((s) => s.openModifierModal);
  const addItem = useCartStore((s) => s.addItem);
  const openCart = useCartStore((s) => s.openCart);
  const setCatalogCache = useCartStore((s) => s.setCatalogCache);
  const highlightedMenuItemId = useCartStore((s) => s.highlightedMenuItemId);
  const requestedMenuCategory = useVoiceStore((s) => s.requestedMenuCategory);
  const setRequestedMenuCategory = useVoiceStore(
    (s) => s.setRequestedMenuCategory
  );

  useEffect(() => {
    setCatalogCache(items);
  }, [items, setCatalogCache]);

  useEffect(() => {
    if (requestedMenuCategory) {
      setSelectedCategory(requestedMenuCategory);
      setRequestedMenuCategory(null);
    }
  }, [requestedMenuCategory, setRequestedMenuCategory]);

  useEffect(() => {
    if (!highlightedMenuItemId) return;
    const el = document.getElementById(`dish-${highlightedMenuItemId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightedMenuItemId]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== "all" && item.category.slug !== selectedCategory) {
        return false;
      }
      if (spiceFilter !== "ALL" && item.spiceLevel !== spiceFilter) {
        return false;
      }
      if (
        dietaryFilter !== "all" &&
        !item.dietaryTags.includes(dietaryFilter)
      ) {
        return false;
      }
      if (q) {
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesDesc = item.description.toLowerCase().includes(q);
        const matchesAlias = item.aliases.some((alias) =>
          alias.toLowerCase().includes(q)
        );
        if (!matchesName && !matchesDesc && !matchesAlias) {
          return false;
        }
      }
      return true;
    });
  }, [items, selectedCategory, spiceFilter, dietaryFilter, searchQuery]);

  const handleQuickOrCustomize = (dish: StoreMenuItem) => {
    if (!dish.isAvailable) return;
    if (dish.modifierGroups.length > 0) {
      openModifierModal(dish);
      return;
    }
    addItem({
      dish,
      quantity: 1,
      selectedModifiers: [],
      source: "WEB_DIRECT",
    });
    openCart();
  };

  return (
    <section id="menu" className="border-b border-border bg-background py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Head (harrisonking.com.ng numbered header + design-taste-frontend head row) */}
        <div className="flex flex-col justify-between gap-6 border-b border-border pb-8 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand-gold">
              01 · Today&apos;s Kitchen Menu
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-brand-emerald sm:text-4xl">
              Nigerian Plates &amp; Grill
            </h2>
          </div>

          <div className="flex w-full flex-col gap-3 sm:flex-row md:w-auto">
            <div className="relative min-w-[260px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search jollof, dodo, egusi, suya..."
                aria-label="Search menu dishes"
                className="pl-9"
              />
            </div>

            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 shrink-0 text-muted-foreground" />
              <select
                value={spiceFilter}
                onChange={(e) =>
                  setSpiceFilter(e.target.value as SpiceLevel | "ALL")
                }
                aria-label="Filter by spice level"
                className="h-10 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="ALL">All Spice Levels</option>
                <option value="NONE">No Heat</option>
                <option value="MILD">Mild</option>
                <option value="MEDIUM">Medium</option>
                <option value="HOT">Pepper Hot</option>
              </select>

              <select
                value={dietaryFilter}
                onChange={(e) => setDietaryFilter(e.target.value)}
                aria-label="Filter by dietary preference"
                className="h-10 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All Dietary</option>
                <option value="signature">Signature</option>
                <option value="halal">Halal</option>
                <option value="gluten-free">Gluten-Free</option>
                <option value="vegan">Vegan</option>
                <option value="pescatarian">Pescatarian</option>
              </select>
            </div>
          </div>
        </div>

        {/* Sticky Category Filter Bar */}
        <div className="sticky top-16 z-20 -mx-4 mt-6 border-b border-border/60 bg-background/95 px-4 py-3 backdrop-blur-sm sm:mx-0 sm:px-0">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={cn(
                "relative shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
                selectedCategory === "all"
                  ? "text-brand-cream"
                  : "border border-border bg-card text-brand-charcoal hover:bg-secondary"
              )}
            >
              {selectedCategory === "all" && (
                <motion.span
                  layoutId="savora-menu-tab"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-brand-emerald"
                />
              )}
              <span className="relative z-10">All Dishes ({items.length})</span>
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={cn(
                  "relative shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
                  selectedCategory === cat.slug
                    ? "text-brand-cream"
                    : "border border-border bg-card text-brand-charcoal hover:bg-secondary"
                )}
              >
                {selectedCategory === cat.slug && (
                  <motion.span
                    layoutId="savora-menu-tab"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-brand-emerald"
                  />
                )}
                <span className="relative z-10">{cat.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Dish Grid */}
        {filteredItems.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-border bg-card p-12 text-center">
            <p className="font-display text-xl font-semibold text-brand-emerald">
              No dishes match those filters
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Try clearing your search or switching back to All Dishes.
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-5 rounded-full"
              onClick={() => {
                setSelectedCategory("all");
                setSearchQuery("");
                setSpiceFilter("ALL");
                setDietaryFilter("all");
              }}
            >
              Reset Menu Filters
            </Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((dish, idx) => {
              const spice = SPICE_LABELS[dish.spiceLevel];
              const isFlipped = flippedCardId === dish.id;
              const isHighlighted = highlightedMenuItemId === dish.id;

              return (
                <motion.article
                  key={dish.id}
                  id={`dish-${dish.id}`}
                  layout
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{
                    duration: 0.42,
                    delay: Math.min(idx % 3, 2) * 0.06,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  whileHover={{ y: -4 }}
                  className={cn(
                    "savora-card group flex flex-col overflow-hidden rounded-2xl border bg-card",
                    !dish.isAvailable && "opacity-75",
                    isHighlighted
                      ? "border-brand-gold ring-2 ring-brand-gold/50"
                      : "border-border"
                  )}
                >
                  {/* Clean Photo Frame — zero captions under image */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary">
                    <Image
                      src={dish.imageUrl}
                      alt={dish.name}
                      fill
                      unoptimized={!dish.imageUrl.includes("unsplash.com")}
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className={cn(
                        "savora-photo-zoom object-cover",
                        !dish.isAvailable && "grayscale"
                      )}
                    />
                  </div>

                  {/* Card Body inside padding */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                          {dish.category.name} · {dish.prepTimeMins}m
                        </span>
                        <div className="flex items-center gap-1.5">
                          {!dish.isAvailable ? (
                            <Badge variant="destructive">Out of Stock</Badge>
                          ) : dish.isFeatured ? (
                            <Badge variant="gold">
                              <Sparkles className="h-3 w-3" />
                              Signature
                            </Badge>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-2 flex items-start justify-between gap-3">
                        <h3 className="font-display text-lg font-semibold leading-snug text-brand-emerald">
                          {dish.name}
                        </h3>
                        <span className="shrink-0 font-mono text-base font-bold tabular-nums text-brand-charcoal">
                          {formatCurrency(dish.basePriceKobo, currency)}
                        </span>
                      </div>

                      {!isFlipped ? (
                        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                          {dish.description}
                        </p>
                      ) : (
                        <div className="mt-2 space-y-2 rounded-xl bg-secondary/70 p-3 text-xs text-brand-charcoal">
                          <p>
                            <span className="font-semibold">Voice Aliases:</span>{" "}
                            {dish.aliases.length > 0
                              ? dish.aliases.join(", ")
                              : dish.name}
                          </p>
                          <p>
                            <span className="font-semibold">Dietary:</span>{" "}
                            {dish.dietaryTags.length > 0
                              ? dish.dietaryTags.join(", ")
                              : "Prepared fresh to order"}
                          </p>
                          <p>
                            <span className="font-semibold">Customizations:</span>{" "}
                            {dish.modifierGroups.length > 0
                              ? dish.modifierGroups.map((g) => g.name).join(" · ")
                              : "Ready as plated"}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/80 pt-4">
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 text-xs font-medium",
                            spice.color
                          )}
                        >
                          <Flame className="h-3.5 w-3.5" />
                          {spice.label}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setFlippedCardId(isFlipped ? null : dish.id)
                          }
                          aria-label={`Toggle details for ${dish.name}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-brand-emerald"
                        >
                          <Info className="h-3.5 w-3.5" />
                          {isFlipped ? "Hide" : "Details"}
                        </button>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant={dish.isAvailable ? "default" : "secondary"}
                        disabled={!dish.isAvailable}
                        onClick={() => handleQuickOrCustomize(dish)}
                        className="savora-btn rounded-full px-4"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {!dish.isAvailable ? "Unavailable" : "Add to Cart"}
                      </Button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
