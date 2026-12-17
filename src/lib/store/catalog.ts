import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { publicEnv } from "@/lib/env.public";
import { productImageUrl } from "@/lib/images";
import { createPublicClient } from "@/lib/supabase/public";

// Saving a product or category calls updateTag(CATALOG_TAG), so the sitemap and
// page titles follow edits right away.
export const CATALOG_TAG = "catalog";

export const siteUrl = (path = "/") => new URL(path, publicEnv.NEXT_PUBLIC_SITE_URL).toString();

type SeoProduct = { slug: string; name: string; description: string | null; updatedAt: string; image: string | null; imageAlt: string | null };
type SeoCategory = { slug: string; name: string; description: string | null };

// Public catalogue facts for the sitemap and metadata (no stock or prices: those are live).
export async function getSeoCatalog(): Promise<{ products: SeoProduct[]; categories: SeoCategory[] }> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");

  const db = createPublicClient();
  const [{ data: products }, { data: categories }] = await Promise.all([
    db
      .from("products")
      .select("slug, name, description, updated_at, product_images(storage_path, alt, sort_order)")
      .eq("status", "active")
      .order("created_at", { ascending: false }),
    db.from("categories").select("slug, name, description").order("sort_order"),
  ]);

  return {
    products: (products ?? []).map((p) => {
      const images = (p as unknown as { product_images: { storage_path: string; alt: string; sort_order: number }[] }).product_images
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order);
      const first = images[0];
      return {
        slug: p.slug,
        name: p.name,
        description: p.description,
        updatedAt: p.updated_at,
        image: first ? absoluteImage(productImageUrl(first.storage_path)) : null,
        imageAlt: first?.alt ?? null,
      };
    }),
    categories: (categories ?? []).map((c) => ({ slug: c.slug, name: c.name, description: c.description })),
  };
}

export async function getSeoProduct(slug: string) {
  return (await getSeoCatalog()).products.find((p) => p.slug === slug) ?? null;
}

export async function getSeoCategory(slug: string) {
  return (await getSeoCatalog()).categories.find((c) => c.slug === slug) ?? null;
}

export const absoluteImage = (url: string) => (url.startsWith("http") ? url : siteUrl(url));

// Shortens copy to a search-snippet length on a word boundary.
export function snippet(text: string | null | undefined, max = 155) {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, t.lastIndexOf(" ", max - 1)).replace(/[,.;:]$/, "")}…`;
}
