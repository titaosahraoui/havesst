import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductGrid, ProductGridSkeleton } from "@/components/products/product-grid";
import { getSeoCategory, snippet } from "@/lib/store/catalog";

export async function generateMetadata({ params }: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = await getSeoCategory(slug);
  if (!category) return { title: "Not found", robots: { index: false } };
  const description = snippet(category.description) || `Shop HOVEST ${category.name.toLowerCase()}. Cash on delivery to all 69 wilayas.`;
  return {
    title: category.name,
    description,
    alternates: { canonical: `/categories/${category.slug}` },
    openGraph: { title: `${category.name} | HOVEST`, description, url: `/categories/${category.slug}` },
  };
}

export default function CategoryPage({ params }: PageProps<"/categories/[slug]">) {
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-24 pt-10 md:px-10 md:pt-16">
      <Suspense fallback={<ProductGridSkeleton />}>
        <CategoryContent params={params} />
      </Suspense>
    </div>
  );
}

async function CategoryContent({ params }: Pick<PageProps<"/categories/[slug]">, "params">) {
  const { slug } = await params;
  const category = await getSeoCategory(slug);
  if (!category) notFound();
  return (
    <>
      <h1 className="type-headline text-6xl capitalize md:text-8xl">{category.name}</h1>
      <ProductGrid categorySlug={slug} />
    </>
  );
}
