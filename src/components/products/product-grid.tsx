import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { productImageUrl } from "@/lib/images";
import { formatMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

// Server Component: reads active products (RLS allows anonymous reads of active items only).
export async function ProductGrid({ categorySlug }: { categorySlug?: string }) {
  await connection(); // render per request: stock and prices change from the admin

  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select("id, name, slug, price_cents, collection, categories!inner(slug), product_images(storage_path, alt, sort_order)")
    .eq("status", "active")
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false });

  if (categorySlug) query = query.eq("categories.slug", categorySlug);

  const { data: products, error } = await query;

  if (error) {
    return <p className="mt-12 text-destructive">Could not load products. Check your Supabase settings in .env.local.</p>;
  }
  if (!products?.length) {
    return <p className="mt-12 text-muted-foreground">No products yet. Add some from the admin dashboard.</p>;
  }

  return (
    <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
      {products.map((p) => {
        const images = (p as unknown as { product_images: { storage_path: string; alt: string; sort_order: number }[] }).product_images
          .slice()
          .sort((a, b) => a.sort_order - b.sort_order);
        const cover = images[0];
        return (
          <Link key={p.id} href={`/products/${p.slug}`} className="group">
            <div className="overflow-hidden rounded-[1.5rem] bg-hv-studio">
              {cover ? (
                <Image
                  src={productImageUrl(cover.storage_path)}
                  alt={cover.alt}
                  width={900}
                  height={1200}
                  sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                  className="aspect-[3/4] w-full object-cover transition-transform duration-700 ease-hv group-hover:scale-[1.04]"
                />
              ) : (
                <div className="aspect-[3/4]" />
              )}
            </div>
            <p className="mt-3 font-semibold">{p.name}</p>
            <p className="text-sm text-muted-foreground">{formatMoney(p.price_cents)}</p>
          </Link>
        );
      })}
    </div>
  );
}

export function ProductGridSkeleton() {
  return (
    <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i}>
          <Skeleton className="aspect-[3/4] rounded-[1.5rem]" />
          <Skeleton className="mt-3 h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}
