"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Check, Minus, Plus } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import type { CartModifierSelection } from "@/types/storefront";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ModifierModal() {
  const dish = useCartStore((s) => s.activeModifierDish);
  const openModifierModal = useCartStore((s) => s.openModifierModal);
  const addItem = useCartStore((s) => s.addItem);
  const openCart = useCartStore((s) => s.openCart);
  const currency = useCartStore((s) => s.currency);

  const [selectedByGroup, setSelectedByGroup] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState<number>(1);
  const [specialNote, setSpecialNote] = useState<string>("");
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!dish) return;
    const defaults: Record<string, string[]> = {};
    for (const group of dish.modifierGroups) {
      const availableOptions = group.options.filter((o) => o.isAvailable);
      if (group.isRequired && availableOptions.length > 0) {
        defaults[group.id] = [availableOptions[0].id];
      } else {
        defaults[group.id] = [];
      }
    }
    setSelectedByGroup(defaults);
    setQuantity(1);
    setSpecialNote("");
    setValidationError(null);
  }, [dish]);

  const selectedModifiers = useMemo<CartModifierSelection[]>(() => {
    if (!dish) return [];
    const chosenIds = new Set(Object.values(selectedByGroup).flat());
    return dish.modifierGroups
      .flatMap((g) => g.options)
      .filter((opt) => chosenIds.has(opt.id))
      .map((opt) => ({
        id: opt.id,
        name: opt.name,
        priceDeltaKobo: opt.priceDeltaKobo,
      }));
  }, [dish, selectedByGroup]);

  const unitTotalKobo = useMemo(() => {
    if (!dish) return 0;
    return (
      dish.basePriceKobo +
      selectedModifiers.reduce((sum, mod) => sum + mod.priceDeltaKobo, 0)
    );
  }, [dish, selectedModifiers]);

  if (!dish) return null;

  const toggleOption = (
    groupId: string,
    optionId: string,
    maxSelections: number
  ) => {
    setValidationError(null);
    setSelectedByGroup((prev) => {
      const current = prev[groupId] ?? [];
      if (maxSelections === 1) {
        return { ...prev, [groupId]: [optionId] };
      }
      if (current.includes(optionId)) {
        return {
          ...prev,
          [groupId]: current.filter((id) => id !== optionId),
        };
      }
      if (current.length >= maxSelections) {
        return {
          ...prev,
          [groupId]: [...current.slice(1), optionId],
        };
      }
      return { ...prev, [groupId]: [...current, optionId] };
    });
  };

  const handleConfirmAdd = () => {
    for (const group of dish.modifierGroups) {
      const availableCount = group.options.filter((o) => o.isAvailable).length;
      const chosen = selectedByGroup[group.id] ?? [];
      if (group.isRequired && availableCount > 0 && chosen.length === 0) {
        setValidationError(`Please select an option for ${group.name}.`);
        return;
      }
    }

    addItem({
      dish,
      quantity,
      selectedModifiers,
      specialNote,
      source: "WEB_DIRECT",
    });
    openModifierModal(null);
    openCart();
  };

  return (
    <Dialog open={Boolean(dish)} onOpenChange={(open) => !open && openModifierModal(null)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto p-0 sm:max-w-xl">
        <div className="relative h-48 w-full overflow-hidden bg-secondary">
          <Image
            src={dish.imageUrl}
            alt={dish.name}
            fill
            unoptimized={!dish.imageUrl.includes("unsplash.com")}
            sizes="576px"
            className="object-cover"
          />
        </div>

        <div className="space-y-5 p-6">
          <DialogHeader>
            <div className="flex items-start justify-between gap-4 pr-6">
              <div>
                <DialogTitle className="text-2xl text-brand-emerald">
                  {dish.name}
                </DialogTitle>
                <DialogDescription className="mt-1">
                  {dish.description}
                </DialogDescription>
              </div>
              <span className="shrink-0 font-mono text-lg font-bold text-brand-charcoal">
                {formatCurrency(dish.basePriceKobo, currency)}
              </span>
            </div>
          </DialogHeader>

          {/* Modifier Groups */}
          <div className="space-y-5">
            {dish.modifierGroups.map((group) => {
              const selected = selectedByGroup[group.id] ?? [];
              return (
                <div key={group.id} className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-brand-emerald">
                      {group.name}
                    </span>
                    <Badge variant={group.isRequired ? "gold" : "secondary"}>
                      {group.isRequired
                        ? "Required"
                        : `Optional · Up to ${group.maxSelections}`}
                    </Badge>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {group.options.map((opt) => {
                      const isChosen = selected.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!opt.isAvailable}
                          onClick={() =>
                            toggleOption(group.id, opt.id, group.maxSelections)
                          }
                          className={cn(
                            "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors",
                            isChosen
                              ? "border-brand-emerald bg-brand-emerald/5 font-semibold text-brand-emerald"
                              : "border-border bg-card text-brand-charcoal hover:bg-secondary/60",
                            !opt.isAvailable && "cursor-not-allowed opacity-45"
                          )}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={cn(
                                "flex h-4 w-4 items-center justify-center rounded-full border",
                                isChosen
                                  ? "border-brand-emerald bg-brand-emerald text-white"
                                  : "border-input"
                              )}
                            >
                              {isChosen && <Check className="h-2.5 w-2.5" />}
                            </span>
                            {opt.name}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {opt.priceDeltaKobo > 0
                              ? `+${formatCurrency(opt.priceDeltaKobo, currency)}`
                              : "Included"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2">
            <Label htmlFor="dish-special-note">Kitchen Note (Optional)</Label>
            <Input
              id="dish-special-note"
              value={specialNote}
              onChange={(e) => setSpecialNote(e.target.value)}
              placeholder="e.g., Sauce on the side, extra spicy, no onions"
              maxLength={240}
            />
          </div>

          {validationError && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {validationError}
            </p>
          )}

          {/* Quantity & Submit */}
          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="h-9 w-9 rounded-full"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-8 text-center font-mono text-base font-bold">
                {quantity}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                aria-label="Increase quantity"
                className="h-9 w-9 rounded-full"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <Button
              type="button"
              variant="gold"
              size="lg"
              onClick={handleConfirmAdd}
              className="savora-btn rounded-full px-6"
            >
              Add to Bag · {formatCurrency(unitTotalKobo * quantity, currency)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
