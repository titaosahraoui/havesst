import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductView, type ProductViewData } from "@/components/products/product-view";
import { Skeleton } from "@/components/ui/skeleton";
import { productImageUrl } from "@/lib/images";
import { getSeoProduct, siteUrl, snippet } from "@/lib/store/catalog";
import { browseReturnHref } from "@/lib/store/browse-filters";
import { getStoreContact } from "@/lib/store/contact";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getSeoProduct(slug);
  if (!product) return { title: "Product not found", robots: { index: false } };
  const description = snippet(product.description) || `${product.name} by HOVEST. Cash on delivery to all 69 wilayas.`;
  return {
    title: product.name,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      type: "website",
      title: `${product.name} | HOVEST`,
      description,
      url: `/products/${product.slug}`,
      images: product.image ? [{ url: product.image, alt: product.imageAlt ?? product.name }] : undefined,
    },
  };
}

export default function ProductPage({ params, searchParams }: PageProps<"/products/[slug]">) {
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-24 pt-8 md:px-10">
      <Suspense fallback={<ProductSkeleton />}>
        <ProductContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProductContent({ params, searchParams }: Pick<PageProps<"/products/[slug]">, "params" | "searchParams">) {
  await connection(); // live stock and prices
  const { slug } = await params;
  const { color, from } = await searchParams;
  const initialColour = typeof color === "string" ? color : undefined;
  const supabase = await createClient();

  const { data: product } = await supabase
    .from("products")
    .select(
      "id, name, slug, collection, description, details, size_guide, price_cents, compare_at_price_cents, product_variants(id, sku, color_name, color_hex, size, price_cents, stock, is_active, sort_order), product_images(storage_path, alt, color_name, sort_order)",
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
    sizeGuide: p.size_guide,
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
  return (
    <>
      <ProductJsonLd product={data} />
      <ProductView key={JSON.stringify([slug, initialColour])} product={data} whatsappUrl={whatsappUrl} initialColour={initialColour} continueShoppingHref={browseReturnHref(typeof from === "string" ? from : undefined)} />
    </>
  );
}

// Google rich results: name, photos, price range in DZD, in stock or not.
function ProductJsonLd({ product }: { product: ProductViewData }) {
  const prices = product.variants.map((v) => v.priceCents);
  const low = Math.min(product.priceCents, ...prices) / 100;
  const high = Math.max(product.priceCents, ...prices) / 100;
  const inStock = product.variants.some((v) => v.stock > 0);
  const url = siteUrl(`/products/${product.slug}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description ?? undefined,
    image: product.images.slice(0, 6).map((i) => (i.url.startsWith("http") ? i.url : siteUrl(i.url))),
    brand: { "@type": "Brand", name: "HOVEST" },
    url,
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "DZD",
      lowPrice: low,
      highPrice: high,
      offerCount: product.variants.length || 1,
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url,
    },
  };
  return (
    <script
      type="application/ld+json"
      // Escaping "<" keeps product text from closing the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
    />
  );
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
