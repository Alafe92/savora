"use client";

import { useRef, useState } from "react";
import { ImagePlus, Upload } from "lucide-react";
import { DEFAULT_DISH_IMAGE_URL } from "@/lib/validators/admin-menu";
import type { StoreMenuItem } from "@/types/storefront";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface DishFormValues {
  categoryId: string;
  name: string;
  description: string;
  imageUrl: string;
  smallNaira: string;
  mediumNaira: string;
  largeNaira: string;
  spiceLevel: "NONE" | "MILD" | "MEDIUM" | "HOT";
  prepTimeMins: string;
  dietaryTagsText: string;
  aliasesText: string;
  isFeatured: boolean;
  isAvailable: boolean;
}

export function extractDishSizePrices(dish: StoreMenuItem): {
  smallNaira: string;
  mediumNaira: string;
  largeNaira: string;
} {
  const smallNaira = String(Math.round(dish.basePriceKobo / 100));
  const sizeGroup = dish.modifierGroups.find((g) =>
    /portion|size/i.test(g.slug) || /portion|size/i.test(g.name)
  );

  if (!sizeGroup) {
    return { smallNaira, mediumNaira: "", largeNaira: "" };
  }

  const mediumOpt = sizeGroup.options.find((o) => /\bmedium\b/i.test(o.name));
  const largeOpt = sizeGroup.options.find((o) => /\blarge\b/i.test(o.name));

  return {
    smallNaira,
    mediumNaira: mediumOpt
      ? String(Math.round((dish.basePriceKobo + mediumOpt.priceDeltaKobo) / 100))
      : "",
    largeNaira: largeOpt
      ? String(Math.round((dish.basePriceKobo + largeOpt.priceDeltaKobo) / 100))
      : "",
  };
}

export function dishToFormValues(dish: StoreMenuItem): DishFormValues {
  const sizes = extractDishSizePrices(dish);
  return {
    categoryId: dish.categoryId,
    name: dish.name,
    description: dish.description,
    imageUrl: dish.imageUrl || DEFAULT_DISH_IMAGE_URL,
    smallNaira: sizes.smallNaira,
    mediumNaira: sizes.mediumNaira,
    largeNaira: sizes.largeNaira,
    spiceLevel: dish.spiceLevel,
    prepTimeMins: String(dish.prepTimeMins),
    dietaryTagsText: dish.dietaryTags.join(", "),
    aliasesText: dish.aliases.join(", "),
    isFeatured: dish.isFeatured,
    isAvailable: dish.isAvailable,
  };
}

export function buildDishPayload(values: DishFormValues) {
  const smallNum = Number(values.smallNaira || 0);
  const mediumTrim = values.mediumNaira.trim();
  const largeTrim = values.largeNaira.trim();

  const smallKobo = Math.round(smallNum * 100);
  const mediumKobo = mediumTrim ? Math.round(Number(mediumTrim) * 100) : null;
  const largeKobo = largeTrim ? Math.round(Number(largeTrim) * 100) : null;

  const splitCommaList = (raw: string) =>
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  return {
    categoryId: values.categoryId,
    name: values.name.trim(),
    description: values.description.trim(),
    basePriceKobo: smallKobo,
    imageUrl: values.imageUrl.trim() || DEFAULT_DISH_IMAGE_URL,
    spiceLevel: values.spiceLevel,
    prepTimeMins: Math.max(1, Math.round(Number(values.prepTimeMins || 25))),
    dietaryTags: splitCommaList(values.dietaryTagsText),
    aliases: splitCommaList(values.aliasesText),
    isFeatured: values.isFeatured,
    isAvailable: values.isAvailable,
    sizePricesKobo: {
      smallKobo,
      mediumKobo,
      largeKobo,
    },
  };
}

export async function compressImageFileToDataUrl(file: File): Promise<string> {
  if (!/^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.type)) {
    throw new Error("Please select a JPEG, PNG, WebP, or GIF image file.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Image file must be under 10 MB.");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  // Resize/compress onto canvas so photos stay fast & well under payload limits
  return new Promise<string>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const maxWidth = 900;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outputType = file.type === "image/png" ? "image/png" : "image/jpeg";
      const compressed = canvas.toDataURL(outputType, 0.82);
      resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
    };
    img.onerror = () => reject(new Error("Invalid or unreadable image file."));
    img.src = rawDataUrl;
  });
}

interface DishImageFieldProps {
  idPrefix: string;
  imageUrl: string;
  onChange: (nextUrl: string) => void;
  onError?: (msg: string | null) => void;
}

export function DishImageField({
  idPrefix,
  imageUrl,
  onChange,
  onError,
}: DishImageFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setProcessing(true);
    onError?.(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : "Failed to process image.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={`${idPrefix}-image-url`}>Dish / Drink Photo</Label>
      <div className="flex items-center gap-3">
        <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-secondary">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt="Dish preview"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
              <ImagePlus className="h-5 w-5" />
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={processing}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-full"
            >
              <Upload className="h-3.5 w-3.5" />
              {processing ? "Processing..." : "Upload Photo"}
            </Button>
            {imageUrl !== DEFAULT_DISH_IMAGE_URL && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onChange(DEFAULT_DISH_IMAGE_URL)}
                className="rounded-full text-xs text-muted-foreground"
              >
                Reset Photo
              </Button>
            )}
          </div>
          <Input
            id={`${idPrefix}-image-url`}
            value={imageUrl.startsWith("data:") ? "" : imageUrl}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              imageUrl.startsWith("data:")
                ? "Uploaded photo ready (or paste https:// URL)"
                : "Or paste https:// image URL..."
            }
            className="h-8 text-xs"
          />
        </div>
      </div>
    </div>
  );
}
