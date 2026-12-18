import { connection } from "next/server";
import { ProductCards } from "@/components/products/product-cards";
import { CatalogueBrowser, type CatalogueProduct } from "@/components/products/catalogue-browser";
import { Skeleton } from "@/components/ui/skeleton";
import { productImageUrl } from "@/lib/images";
import { formatMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

type GridProduct = {
  id: string;
  slug: string;
  name: string;
  price_cents: number;
  product_images: { storage_path: string; alt: string; color_name: string | null; sort_order: number }[];
  product_variants: { price_cents: number | null; color_name: string | null; size: string | null }[];
};

// Server Component: reads active products (RLS allows anonymous reads of active items only).
export async function ProductGrid({ categorySlug, newArrivals = false }: { categorySlug?: string; newArrivals?: boolean }) {
  await connection(); // render per request: stock and prices change from the admin

  const supabase = await createClient();
  const query = newArrivals
    ? supabase.from("products")
      .select("id, name, slug, price_cents, product_images(storage_path, alt, color_name, sort_order), product_variants!inner(price_cents, color_name, size)")
      .limit(4)
    : supabase.from("products")
      .select(`id, name, slug, price_cents, product_images(storage_path, alt, color_name, sort_order), product_variants(price_cents, color_name, size)${categorySlug ? ", categories!inner(slug)" : ""}`);

  query
    .eq("status", "active")
    .eq("product_variants.is_active", true)
    .gt("product_variants.stock", 0)
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false });

  if (categorySlug && !newArrivals) query.eq("categories.slug", categorySlug);

  const { data, error } = await query;
  const products = data as unknown as GridProduct[] | null;

  if (error) {
    return <p className="mt-12 text-muted-foreground" role="status">Products are temporarily unavailable. Please try again soon.</p>;
  }
  if (newArrivals && !products?.length) {
    return <p className="mt-12 text-muted-foreground" role="status">New arrivals are coming soon.</p>;
  }

  const cards: CatalogueProduct[] = (products ?? []).map((p) => {
    const images = p.product_images.slice().sort((a, b) => a.sort_order - b.sort_order)
      .filter((image) => image.storage_path)
      .map((image) => ({ color: image.color_name, src: productImageUrl(image.storage_path), alt: image.alt }));
    const cover = images[0];
    const prices = newArrivals && p.product_variants.length
      ? p.product_variants.map((variant) => variant.price_cents ?? p.price_cents)
      : [p.price_cents];
    const price = Math.min(...prices);
    const priceLabel = prices.some((value) => value !== price) ? `From ${formatMoney(price)}` : formatMoney(price);
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      image: cover?.src,
      imageAlt: cover?.alt || p.name,
      priceLabel,
      images,
      variants: p.product_variants.map((variant) => ({ size: variant.size, color: variant.color_name })),
    };
  });
  return newArrivals ? <ProductCards products={cards} newArrivals /> : <CatalogueBrowser products={cards} />;
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading products" className="mt-8">
      {count !== 4 && (
        <>
          <div aria-hidden="true" className="grid grid-cols-2 gap-3 border-y border-border py-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-4">
            <Skeleton className="col-span-2 h-[4.5rem] rounded-2xl motion-reduce:animate-none md:col-span-1" />
            <Skeleton className="h-[4.5rem] rounded-2xl motion-reduce:animate-none" />
            <Skeleton className="h-[4.5rem] rounded-2xl motion-reduce:animate-none" />
          </div>
          <p className="mt-5 text-sm text-muted-foreground">Loading products…</p>
        </>
      )}
      <div aria-hidden="true" className={`grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4 ${count === 4 ? "mt-12" : "mt-6 md:grid-cols-3"}`}>
        {Array.from({ length: count }).map((_, i) => (
          <div key={i}>
            <Skeleton className="aspect-[3/4] rounded-[1.5rem] motion-reduce:animate-none" />
            <Skeleton className="mt-3 h-4 w-2/3 motion-reduce:animate-none" />
            <Skeleton className="mt-1 h-4 w-1/3 motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </div>
  );
}
