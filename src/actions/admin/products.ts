"use server";

import { refresh, updateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/store/catalog";
import { z } from "zod";
import { dbError, type ActionResult, OWNER_ONLY } from "@/lib/admin/action-result";
import { isOwner, requireAdmin } from "@/lib/auth";
import { skuPart } from "@/lib/slug";
import { toCents } from "@/lib/money";
import {
  colourwaySchema,
  productFormSchema,
  variantFormSchema,
  type ColourwayValues,
  type ProductFormValues,
  type VariantFormValues,
} from "@/lib/validations/product";

const BUCKET = "product-images";
const uuid = z.uuid();

function invalid(error: z.ZodError): ActionResult<never> {
  return { ok: false, error: "Please check the highlighted fields.", fieldErrors: error.flatten().fieldErrors as Record<string, string[]> };
}

// ---------------------------------------------------------------- products

export async function saveProduct(id: string | null, values: ProductFormValues): Promise<ActionResult<{ id: string }>> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  const parsed = productFormSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  if (id && !uuid.safeParse(id).success) return { ok: false, error: "Invalid product." };

  const v = parsed.data;
  const row = {
    name: v.name,
    slug: v.slug,
    category_id: v.category_id,
    collection: v.collection || null,
    description: v.description || null,
    details: v.details,
    size_guide: v.size_guide === undefined ? undefined : v.size_guide || null,
    price_cents: toCents(v.price),
    compare_at_price_cents: v.compare_at_price == null ? null : toCents(v.compare_at_price),
    status: v.status,
    is_featured: v.is_featured,
  };

  const { data, error } = id
    ? await supabase.from("products").update(row).eq("id", id).select("id").single()
    : await supabase.from("products").insert(row).select("id").single();

  if (error || !data) return { ok: false, error: dbError(error) };
  updateTag(CATALOG_TAG); // sitemap + page titles
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid product." };

  const { data: images } = await supabase.from("product_images").select("storage_path").eq("product_id", id);
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) return { ok: false, error: dbError(error) };

  const files = (images ?? []).map((i) => i.storage_path).filter((p) => !p.startsWith("/") && !p.startsWith("http"));
  if (files.length) await supabase.storage.from(BUCKET).remove(files);
  return { ok: true };
}

// ---------------------------------------------------------------- variants

export async function saveVariant(productId: string, variantId: string | null, values: VariantFormValues): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  const parsed = variantFormSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  if (!uuid.safeParse(productId).success) return { ok: false, error: "Invalid product." };

  const v = parsed.data;
  const row = {
    product_id: productId,
    sku: v.sku.toUpperCase(),
    color_name: v.color_name || null,
    color_hex: v.color_hex || null,
    size: v.size || null,
    price_cents: v.price == null ? null : toCents(v.price),
    stock: v.stock,
    is_active: v.is_active,
  };
  const { error } = variantId
    ? await supabase.from("product_variants").update(row).eq("id", variantId).eq("product_id", productId)
    : await supabase.from("product_variants").insert(row);
  if (error) return { ok: false, error: dbError(error) };
  updateTag(CATALOG_TAG); // sitemap + page titles
  refresh();
  return { ok: true };
}

export async function addColourway(productId: string, values: ColourwayValues): Promise<ActionResult<{ created: number }>> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  const parsed = colourwaySchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  if (!uuid.safeParse(productId).success) return { ok: false, error: "Invalid product." };

  const { color_name, color_hex, sizes, stock, sku_prefix } = parsed.data;
  const { data: last } = await supabase
    .from("product_variants")
    .select("sort_order")
    .eq("product_id", productId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const base = (last?.sort_order ?? 0) + 1;

  const rows = sizes.map((size, i) => ({
    product_id: productId,
    sku: `${sku_prefix}-${skuPart(color_name)}-${skuPart(size)}`,
    color_name,
    color_hex,
    size,
    stock,
    sort_order: base + i,
  }));
  const { error } = await supabase.from("product_variants").insert(rows);
  if (error) return { ok: false, error: dbError(error) };
  updateTag(CATALOG_TAG); // sitemap + page titles
  refresh();
  return { ok: true, data: { created: rows.length } };
}

export async function deleteVariant(variantId: string): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  if (!uuid.safeParse(variantId).success) return { ok: false, error: "Invalid variant." };
  // Past orders keep their snapshot (order_items.variant_id becomes null).
  const { error } = await supabase.from("product_variants").delete().eq("id", variantId);
  if (error) return { ok: false, error: dbError(error) };
  updateTag(CATALOG_TAG); // sitemap + page titles
  refresh();
  return { ok: true };
}

export async function updateStock(variantId: string, stock: number): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = z.object({ variantId: uuid, stock: z.number().int().min(0).max(100000) }).safeParse({ variantId, stock });
  if (!parsed.success) return { ok: false, error: "Stock must be a whole number, 0 or more." };
  const { error } = await supabase.from("product_variants").update({ stock }).eq("id", variantId);
  if (error) return { ok: false, error: dbError(error) };
  updateTag(CATALOG_TAG); // sitemap + page titles
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------- images
// Files are uploaded straight from the browser to Supabase Storage (admin-only
// storage policy), then registered here.

const imageSchema = z.object({
  storage_path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-z-]+\.(webp|jpe?g|png|avif)$/),
  alt: z.string().trim().max(200),
  color_name: z.string().trim().max(60).nullable(),
});

export async function addProductImages(productId: string, images: z.infer<typeof imageSchema>[]): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  const parsed = z.array(imageSchema).min(1).max(20).safeParse(images);
  if (!parsed.success || !uuid.safeParse(productId).success) return { ok: false, error: "Invalid image upload." };
  if (parsed.data.some((i) => !i.storage_path.startsWith(`${productId}/`))) return { ok: false, error: "Invalid image path." };

  const { data: last } = await supabase
    .from("product_images")
    .select("sort_order")
    .eq("product_id", productId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const base = (last?.sort_order ?? 0) + 1;

  const { error } = await supabase
    .from("product_images")
    .insert(parsed.data.map((img, i) => ({ ...img, product_id: productId, sort_order: base + i })));
  if (error) return { ok: false, error: dbError(error) };
  updateTag(CATALOG_TAG); // sitemap + page titles
  refresh();
  return { ok: true };
}

export async function updateProductImage(imageId: string, values: { alt: string; color_name: string | null }): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  const parsed = imageSchema.pick({ alt: true, color_name: true }).safeParse(values);
  if (!parsed.success || !uuid.safeParse(imageId).success) return { ok: false, error: "Invalid image." };
  const { error } = await supabase.from("product_images").update(parsed.data).eq("id", imageId);
  if (error) return { ok: false, error: dbError(error) };
  updateTag(CATALOG_TAG); // sitemap + page titles
  refresh();
  return { ok: true };
}

export async function reorderProductImages(productId: string, orderedIds: string[]): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  const parsed = z.array(uuid).max(100).safeParse(orderedIds);
  if (!parsed.success || !uuid.safeParse(productId).success) return { ok: false, error: "Invalid order." };
  const results = await Promise.all(
    parsed.data.map((id, i) => supabase.from("product_images").update({ sort_order: i + 1 }).eq("id", id).eq("product_id", productId)),
  );
  const failed = results.find((r) => r.error);
  if (failed) return { ok: false, error: dbError(failed.error) };
  updateTag(CATALOG_TAG); // sitemap + page titles
  refresh();
  return { ok: true };
}

export async function deleteProductImage(imageId: string): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  if (!uuid.safeParse(imageId).success) return { ok: false, error: "Invalid image." };
  const { data: img, error } = await supabase.from("product_images").delete().eq("id", imageId).select("storage_path").single();
  if (error) return { ok: false, error: dbError(error) };
  if (img && !img.storage_path.startsWith("/") && !img.storage_path.startsWith("http")) {
    await supabase.storage.from(BUCKET).remove([img.storage_path]);
  }
  updateTag(CATALOG_TAG); // sitemap + page titles
  refresh();
  return { ok: true };
}
