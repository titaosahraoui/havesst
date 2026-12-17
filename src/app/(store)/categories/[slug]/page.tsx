import { Suspense } from "react";
import { ProductGrid, ProductGridSkeleton } from "@/components/products/product-grid";

export default function CategoryPage({ params }: PageProps<"/categories/[slug]">) {
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-24 pt-32 md:px-10">
      <Suspense fallback={<ProductGridSkeleton />}>
        <CategoryContent params={params} />
      </Suspense>
    </div>
  );
}

async function CategoryContent({ params }: Pick<PageProps<"/categories/[slug]">, "params">) {
  const { slug } = await params;
  return (
    <>
      <h1 className="type-headline text-6xl capitalize md:text-8xl">{slug.replace("-", " ")}</h1>
      <ProductGrid categorySlug={slug} />
    </>
  );
}
