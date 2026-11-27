import { z } from "zod";

const DATA_IMAGE_REGEX =
  /^data:image\/(jpeg|jpg|png|webp|avif|gif);base64,[A-Za-z0-9+/=]+$/i;

export const DEFAULT_DISH_IMAGE_URL =
  "https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?auto=format&fit=crop&w=900&q=80";

export const DishImageUrlSchema = z
  .string()
  .trim()
  .max(2_000_000, "Uploaded image is too large (max ~1.5 MB). Please use a smaller image.")
  .refine(
    (val) => {
      if (DATA_IMAGE_REGEX.test(val)) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    {
      message:
        "Image must be a valid https:// URL or an uploaded JPEG, PNG, WebP, or GIF image.",
    }
  );

export const SizePricesKoboSchema = z
  .object({
    smallKobo: z.number().int().min(10_000).max(50_000_000),
    mediumKobo: z
      .number()
      .int()
      .min(10_000)
      .max(50_000_000)
      .optional()
      .nullable(),
    largeKobo: z
      .number()
      .int()
      .min(10_000)
      .max(50_000_000)
      .optional()
      .nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.mediumKobo != null && data.mediumKobo < data.smallKobo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mediumKobo"],
        message: "Medium price must be greater than or equal to Small price.",
      });
    }
    const minForLarge = data.mediumKobo ?? data.smallKobo;
    if (data.largeKobo != null && data.largeKobo < minForLarge) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["largeKobo"],
        message:
          "Large price must be greater than or equal to Medium/Small price.",
      });
    }
  });

export const AdminCreateDishSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(500),
  basePriceKobo: z.number().int().min(10_000).max(50_000_000),
  imageUrl: DishImageUrlSchema.default(DEFAULT_DISH_IMAGE_URL),
  spiceLevel: z.enum(["NONE", "MILD", "MEDIUM", "HOT"]).default("MILD"),
  prepTimeMins: z.number().int().min(1).max(180).default(25),
  dietaryTags: z.array(z.string().trim().min(1)).default([]),
  aliases: z.array(z.string().trim().min(1)).default([]),
  isFeatured: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  sizePricesKobo: SizePricesKoboSchema.optional(),
});

export const AdminUpdateDishSchema = z.object({
  categoryId: z.string().min(1).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(5).max(500).optional(),
  basePriceKobo: z.number().int().min(10_000).max(50_000_000).optional(),
  imageUrl: DishImageUrlSchema.optional(),
  spiceLevel: z.enum(["NONE", "MILD", "MEDIUM", "HOT"]).optional(),
  prepTimeMins: z.number().int().min(1).max(180).optional(),
  dietaryTags: z.array(z.string().trim().min(1)).optional(),
  aliases: z.array(z.string().trim().min(1)).optional(),
  isAvailable: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  sizePricesKobo: SizePricesKoboSchema.optional(),
});

export type SizePricesKoboInput = z.infer<typeof SizePricesKoboSchema>;
