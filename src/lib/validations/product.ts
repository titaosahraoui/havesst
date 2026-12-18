import { z } from "zod";

// Admin product form. Prices are typed in dinars (e.g. 5500) and stored as centimes.
export const productFormSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes only"),
  category_id: z.uuid().nullable(),
  collection: z.string().trim().max(60).optional().or(z.literal("")),
  description: z.string().trim().max(4000).optional().or(z.literal("")),
  details: z.array(z.string().trim().min(1).max(80)).max(12),
  size_guide: z.string().trim().max(4000).optional(),
  price: z.number().min(0).max(10_000_000),
  compare_at_price: z.number().min(0).max(10_000_000).nullable(),
  status: z.enum(["draft", "active", "archived"]),
  is_featured: z.boolean(),
});

export const variantFormSchema = z.object({
  sku: z.string().trim().min(2).max(60),
  color_name: z.string().trim().max(60).optional().or(z.literal("")),
  color_hex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .or(z.literal("")),
  size: z.string().trim().max(20).optional().or(z.literal("")),
  price: z.number().min(0).max(10_000_000).nullable(),
  stock: z.number().int().min(0).max(100000),
  is_active: z.boolean(),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
export type VariantFormValues = z.infer<typeof variantFormSchema>;

// "Add a colourway": one colour in several sizes at once.
export const colourwaySchema = z.object({
  color_name: z.string().trim().min(1, "Colour name").max(60),
  color_hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  sizes: z.array(z.string().trim().min(1).max(20)).min(1, "At least one size").max(12),
  stock: z.number().int().min(0).max(100000),
  sku_prefix: z.string().trim().min(2).max(30).regex(/^[A-Z0-9-]+$/, "Capitals, numbers and dashes"),
});

export type ColourwayValues = z.infer<typeof colourwaySchema>;
