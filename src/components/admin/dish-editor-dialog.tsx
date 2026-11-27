"use client";

import { useEffect, useState } from "react";
import type { StoreCategory, StoreMenuItem } from "@/types/storefront";
import {
  DishImageField,
  buildDishPayload,
  dishToFormValues,
  type DishFormValues,
} from "@/components/admin/dish-form-shared";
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
import { Switch } from "@/components/ui/switch";

interface DishEditorDialogProps {
  dish: StoreMenuItem | null;
  categories: StoreCategory[];
  onClose: () => void;
  onSaved: (updated: StoreMenuItem) => void;
}

export function DishEditorDialog({
  dish,
  categories,
  onClose,
  onSaved,
}: DishEditorDialogProps) {
  const [values, setValues] = useState<DishFormValues | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (dish) {
      setValues(dishToFormValues(dish));
      setError(null);
    } else {
      setValues(null);
    }
  }, [dish]);

  if (!dish || !values) return null;

  const updateField = <K extends keyof DishFormValues>(
    key: K,
    val: DishFormValues[K]
  ) => {
    setValues((prev) => (prev ? { ...prev, [key]: val } : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const payload = buildDishPayload(values);
      const res = await fetch(`/api/admin/menu/${dish.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        item?: StoreMenuItem;
        error?: string;
        issues?: Array<{ message: string }>;
      };

      if (!res.ok || !data.ok || !data.item) {
        const detail = data.issues?.[0]?.message ?? data.error;
        setError(detail ?? "Could not save dish updates.");
        return;
      }

      onSaved(data.item);
      onClose();
    } catch {
      setError("Network error saving dish changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(dish)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-xl text-brand-emerald">
            Edit Dish / Drink
          </DialogTitle>
          <DialogDescription>
            Update photo, Small / Medium / Large pricing, description, tags, and
            live stock for {dish.name}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <DishImageField
            idPrefix="edit-dish"
            imageUrl={values.imageUrl}
            onChange={(url) => updateField("imageUrl", url)}
            onError={setError}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="edit-dish-name">Dish / Drink Name</Label>
              <Input
                id="edit-dish-name"
                required
                value={values.name}
                onChange={(e) => updateField("name", e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="edit-dish-category">Category</Label>
              <select
                id="edit-dish-category"
                value={values.categoryId}
                onChange={(e) => updateField("categoryId", e.target.value)}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-secondary/40 p-3 space-y-2">
            <p className="text-xs font-semibold text-brand-emerald">
              Portion / Size Pricing (₦ NGN)
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <Label htmlFor="edit-price-small" className="text-xs">
                  Small / Base *
                </Label>
                <Input
                  id="edit-price-small"
                  type="number"
                  min={100}
                  required
                  value={values.smallNaira}
                  onChange={(e) => updateField("smallNaira", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="edit-price-medium" className="text-xs">
                  Medium (opt.)
                </Label>
                <Input
                  id="edit-price-medium"
                  type="number"
                  min={100}
                  placeholder="Optional"
                  value={values.mediumNaira}
                  onChange={(e) => updateField("mediumNaira", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="edit-price-large" className="text-xs">
                  Large (opt.)
                </Label>
                <Input
                  id="edit-price-large"
                  type="number"
                  min={100}
                  placeholder="Optional"
                  value={values.largeNaira}
                  onChange={(e) => updateField("largeNaira", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="edit-dish-spice">Spice Level</Label>
              <select
                id="edit-dish-spice"
                value={values.spiceLevel}
                onChange={(e) =>
                  updateField(
                    "spiceLevel",
                    e.target.value as DishFormValues["spiceLevel"]
                  )
                }
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                <option value="NONE">None</option>
                <option value="MILD">Mild</option>
                <option value="MEDIUM">Medium</option>
                <option value="HOT">Hot</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="edit-dish-prep">Prep Time (mins)</Label>
              <Input
                id="edit-dish-prep"
                type="number"
                min={1}
                max={180}
                required
                value={values.prepTimeMins}
                onChange={(e) => updateField("prepTimeMins", e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="edit-dish-desc">Description</Label>
            <Input
              id="edit-dish-desc"
              required
              value={values.description}
              onChange={(e) => updateField("description", e.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="edit-dish-tags">Dietary Tags (comma-separated)</Label>
              <Input
                id="edit-dish-tags"
                value={values.dietaryTagsText}
                onChange={(e) => updateField("dietaryTagsText", e.target.value)}
                placeholder="halal, signature, gluten-free"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="edit-dish-aliases">
                Voice Aliases (comma-separated)
              </Label>
              <Input
                id="edit-dish-aliases"
                value={values.aliasesText}
                onChange={(e) => updateField("aliasesText", e.target.value)}
                placeholder="jollof, party jollof"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 rounded-xl border border-border bg-card px-4 py-3">
            <div className="flex items-center gap-2">
              <Switch
                id="edit-dish-available"
                checked={values.isAvailable}
                onCheckedChange={(checked) => updateField("isAvailable", checked)}
              />
              <Label htmlFor="edit-dish-available" className="text-xs font-medium">
                {values.isAvailable ? "In Stock" : "Out of Stock (86'd)"}
              </Label>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="edit-dish-featured"
                checked={values.isFeatured}
                onCheckedChange={(checked) => updateField("isFeatured", checked)}
              />
              <Label htmlFor="edit-dish-featured" className="text-xs font-medium">
                Signature / Featured
              </Label>
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-full"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="gold"
              disabled={saving}
              className="rounded-full"
            >
              {saving ? "Saving Changes..." : "Save Dish Changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
