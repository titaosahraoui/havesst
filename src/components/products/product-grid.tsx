import Link from "next/link";
import { connection } from "next/server";
import { ProductCover } from "@/components/products/product-cover";
import { Skeleton } from "@/components/ui/skeleton";
import { productImageUrl } from "@/lib/images";
import { formatMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

type GridProduct = {
  id: string;
  slug: string;
  name: string;
  price_cents: number;
  product_images: { storage_path: string; alt: string; sort_order: number }[];
  product_variants?: { price_cents: number | null }[];
};

// Server Component: reads active products (RLS allows anonymous reads of active items only).
export async function ProductGrid({ categorySlug, newArrivals = false }: { categorySlug?: string; newArrivals?: boolean }) {
  await connection(); // render per request: stock and prices change from the admin

  const supabase = await createClient();
  const query = newArrivals
    ? supabase.from("products")
      .select("id, name, slug, price_cents, product_images(storage_path, alt, sort_order), product_variants!inner(price_cents, stock, is_active)")
      .eq("product_variants.is_active", true)
      .gt("product_variants.stock", 0)
      .limit(4)
    : supabase.from("products")
      .select("id, name, slug, price_cents, collection, categories!inner(slug), product_images(storage_path, alt, sort_order)");

  query
    .eq("status", "active")
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false });

  if (categorySlug && !newArrivals) query.eq("categories.slug", categorySlug);

  const { data, error } = await query;
  const products = data as unknown as GridProduct[] | null;

  if (error) {
    return <p className="mt-12 text-muted-foreground" role="status">Products are temporarily unavailable. Please try again soon.</p>;
  }
  if (!products?.length) {
    return <p className="mt-12 text-muted-foreground" role="status">{newArrivals ? "New arrivals are coming soon." : "No products available yet."}</p>;
  }

  return (
    <div className={`mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4 ${newArrivals ? "" : "md:grid-cols-3"}`}>
      {products.map((p) => {
        const images = p.product_images
          .slice()
          .sort((a, b) => a.sort_order - b.sort_order);
        const cover = images[0];
        const prices = p.product_variants?.length
          ? p.product_variants.map((variant) => variant.price_cents ?? p.price_cents)
          : [p.price_cents];
        const price = Math.min(...prices);
        const priceLabel = prices.some((value) => value !== price) ? `From ${formatMoney(price)}` : formatMoney(price);
        return (
          <Link key={p.id} href={`/products/${p.slug}`} className="group rounded-[1.5rem] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-hv-green">
            <ProductCover
              src={cover?.storage_path ? productImageUrl(cover.storage_path) : undefined}
              alt={cover?.alt || p.name}
            />
            <p className="mt-3 font-semibold group-hover:underline group-hover:underline-offset-4">{p.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">{priceLabel}</p>
          </Link>
        );
      })}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading products" className={`mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4 ${count === 4 ? "" : "md:grid-cols-3"}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}>
          <Skeleton className="aspect-[3/4] rounded-[1.5rem] motion-reduce:animate-none" />
          <Skeleton className="mt-3 h-4 w-2/3 motion-reduce:animate-none" />
          <Skeleton className="mt-1 h-4 w-1/3 motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}
