import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductGrid, ProductGridSkeleton } from "@/components/products/product-grid";
import { ColorwayCards } from "@/components/storefront/colorway-cards";
import { ColorwayRail } from "@/components/storefront/colorway-rail";
import { Hero } from "@/components/storefront/hero";
import { getSeoCatalog, siteUrl } from "@/lib/store/catalog";
import { createPublicClient } from "@/lib/supabase/public";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const HERO_POSTER = "/brand/videos/rul3ue9t7oo3-poster.jpg";

export default function HomePage() {
  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: "HOVEST",
    slogan: "Wear Your Narrative",
    url: siteUrl("/"),
    logo: siteUrl("/brand/logo-square.png"),
    areaServed: { "@type": "Country", name: "Algeria" },
    currenciesAccepted: "DZD",
    paymentAccepted: "Cash on delivery",
  };
  return (
    <>
      {/* The hero video's poster is the first big thing on screen: fetch it early. React hoists this into <head>. */}
      <link rel="preload" as="image" href={HERO_POSTER} fetchPriority="high" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd).replace(/</g, "\\u003c") }} />
      <Hero />

      <section id="new-arrivals" aria-labelledby="new-arrivals-title" className="mx-auto max-w-[1440px] scroll-mt-16 px-5 py-16 md:px-10 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="type-eyebrow text-hv-green">Shop HOVEST</p>
            <h2 id="new-arrivals-title" className="type-headline mt-3 text-5xl text-hv-green-ink md:text-7xl">New arrivals</h2>
          </div>
          <Link href="/products" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-hv-green px-5 py-3 type-eyebrow text-hv-green hover:bg-hv-green hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-hv-green">
            Shop all <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <Suspense fallback={<ProductGridSkeleton count={4} />}>
          <ProductGrid newArrivals />
        </Suspense>
      </section>

      <ColorwayRail>
        <Suspense fallback={<ColorwayCards />}>
          <ShoppableColorways />
        </Suspense>
      </ColorwayRail>

      <section aria-labelledby="campaign-title" className="bg-hv-green-ink text-white">
        <div className="mx-auto grid max-w-[1440px] items-center gap-10 px-5 py-16 md:grid-cols-[0.95fr_1fr] md:gap-16 md:px-10 md:py-24">
          <div>
            <p className="type-eyebrow text-hv-lavender">The campaign</p>
            <h2 id="campaign-title" className="type-headline mt-5 max-w-xl text-6xl md:text-7xl lg:text-8xl">Feel like a brand new person</h2>
            <p className="mt-6 max-w-sm text-base leading-relaxed text-white/80">Pastel purple, oversized silhouettes and the graphics that tell your story.</p>
            <Suspense fallback={<CampaignLink />}>
              <CampaignProductLink />
            </Suspense>
          </div>
          <figure>
            <Image
              src="/brand/photos/r5sith59q6qr.webp"
              alt="Two people wearing the lavender Brand New Person hoodie"
              width={1200}
              height={1500}
              sizes="(min-width: 768px) 50vw, 100vw"
              className="aspect-[4/5] w-full rounded-[2rem] object-cover"
            />
            <figcaption className="mt-3 text-sm text-white/70">Brand New Person · FW26/27</figcaption>
          </figure>
        </div>
      </section>

      <section aria-labelledby="range-title" className="mx-auto max-w-[1440px] px-5 py-16 md:px-10 md:py-24">
        <h2 id="range-title" className="type-display text-3xl text-hv-green md:text-5xl">The range</h2>
        <Suspense fallback={<p className="mt-8" role="status">Loading collections…</p>}>
          <CollectionLinks />
        </Suspense>
      </section>
    </>
  );
}

async function ShoppableColorways() {
  await connection(); // campaign availability follows live stock
  const { data, error } = await createPublicClient()
    .from("products")
    .select("slug, product_variants(color_name)")
    .eq("slug", "urban-legacy-hoodie")
    .eq("status", "active")
    .eq("product_variants.is_active", true)
    .gt("product_variants.stock", 0)
    .maybeSingle();

  if (error) return <ColorwayCards shopLinks={null} />;

  const product = data as unknown as { slug: string; product_variants: { color_name: string | null }[] } | null;
  const shopLinks = Object.fromEntries(product?.product_variants.flatMap(({ color_name }) => color_name
    ? [[color_name, `/products/${product.slug}?${new URLSearchParams({ color: color_name })}`]]
    : []) ?? []);
  return <ColorwayCards shopLinks={shopLinks} />;
}

function CampaignLink({ productSlug }: { productSlug?: string }) {
  return (
    <Link href={productSlug ? `/products/${productSlug}` : "/products"} className="mt-8 inline-flex min-h-12 items-center gap-3 rounded-full bg-hv-bone px-6 py-4 type-eyebrow text-hv-green-ink hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
      {productSlug ? "Shop the hoodie" : "Explore the drop"} <ArrowUpRight size={18} aria-hidden="true" />
    </Link>
  );
}

async function CampaignProductLink() {
  const { products } = await getSeoCatalog();
  const hoodie = products.find((product) => product.slug === "brand-new-person-hoodie");
  return <CampaignLink productSlug={hoodie?.slug} />;
}

const collectionPhotos = [
  { slug: "hoodies", photo: "ek4bs9qt9jn8" },
  { slug: "t-shirts", photo: "394344445483" },
  { slug: "caps", photo: "k4ddotddgxzh" },
];

async function CollectionLinks() {
  const { categories } = await getSeoCatalog();
  return (
    <>
      <div className="mt-8 grid gap-5 md:mt-12 md:grid-cols-3">
        {collectionPhotos.map(({ slug, photo }) => {
          const category = categories.find((item) => item.slug === slug);
          if (!category) return null;
          return (
            <Link key={slug} href={`/categories/${slug}`} className="group grid grid-cols-[minmax(0,2fr)_3fr] items-center gap-4 rounded-[1.5rem] bg-white p-3 text-hv-green-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-hv-green md:block md:p-4">
              <div className="overflow-hidden rounded-2xl bg-hv-studio">
                <Image
                  src={`/brand/photos/${photo}.webp`}
                  alt=""
                  width={1200}
                  height={1600}
                  sizes="(min-width: 1440px) 410px, (min-width: 768px) 30vw, 40vw"
                  className="aspect-[3/4] w-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-hv motion-safe:group-hover:scale-[1.04]"
                />
              </div>
              <div className="flex items-center justify-between gap-2 pr-2 md:px-2 md:py-5">
                <span className="type-headline text-3xl lg:text-4xl">{category.name}</span>
                <ArrowUpRight className="size-6 shrink-0" aria-hidden="true" />
              </div>
            </Link>
          );
        })}
      </div>
      <Link href="/products" className="mt-8 inline-flex items-center gap-2 py-3 type-eyebrow text-hv-green hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-hv-green">
        Browse all products <ArrowDownRight size={18} aria-hidden="true" />
      </Link>
    </>
  );
}
