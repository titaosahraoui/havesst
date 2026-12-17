import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductView, type ProductViewData } from "@/components/products/product-view";
import { Skeleton } from "@/components/ui/skeleton";
import { productImageUrl } from "@/lib/images";
import { getStoreContact } from "@/lib/store/contact";
import { createClient } from "@/lib/supabase/server";

export default function ProductPage({ params }: PageProps<"/products/[slug]">) {
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-24 pt-24 md:px-10">
      <Suspense fallback={<ProductSkeleton />}>
        <ProductContent params={params} />
      </Suspense>
    </div>
  );
}

async function ProductContent({ params }: Pick<PageProps<"/products/[slug]">, "params">) {
  await connection(); // live stock and prices
  const { slug } = await params;
  const supabase = await createClient();

  const { data: product } = await supabase
    .from("products")
    .select(
      "id, name, slug, collection, description, details, price_cents, compare_at_price_cents, product_variants(id, sku, color_name, color_hex, size, price_cents, stock, is_active, sort_order), product_images(storage_path, alt, color_name, sort_order)",
    )
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();

  if (!product) notFound();

  const p = product as typeof product & {
    product_variants: { id: string; sku: string; color_name: string | null; color_hex: string | null; size: string | null; price_cents: number | null; stock: number; is_active: boolean; sort_order: number }[];
    product_images: { storage_path: string; alt: string; color_name: string | null; sort_order: number }[];
  };

  const data: ProductViewData = {
    name: p.name,
    slug: p.slug,
    collection: p.collection,
    description: p.description,
    details: p.details,
    priceCents: p.price_cents,
    compareAtCents: p.compare_at_price_cents,
    variants: p.product_variants
      .filter((v) => v.is_active)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((v) => ({
        id: v.id,
        color: v.color_name,
        hex: v.color_hex,
        size: v.size,
        priceCents: v.price_cents ?? p.price_cents,
        stock: v.stock,
      })),
    images: p.product_images
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({ url: productImageUrl(i.storage_path), alt: i.alt, color: i.color_name })),
  };

  const { whatsappUrl } = await getStoreContact();
  return <ProductView product={data} whatsappUrl={whatsappUrl} />;
}

function ProductSkeleton() {
  return (
    <div className="grid gap-10 md:grid-cols-2">
      <Skeleton className="aspect-[3/4] rounded-[2rem]" />
      <div className="space-y-4">
        <Skeleton className="h-12 w-3/4" />
        <Skeleton className="h-6 w-1/4" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}
