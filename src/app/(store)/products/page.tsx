import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductGrid, ProductGridSkeleton } from "@/components/products/product-grid";

export const metadata: Metadata = { title: "Shop" };

export default function ProductsPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-24 pt-32 md:px-10">
      <p className="type-eyebrow text-hv-green">FW26/27</p>
      <h1 className="type-headline mt-3 text-6xl md:text-8xl">Shop all</h1>
      <Suspense fallback={<ProductGridSkeleton />}>
        <ProductGrid />
      </Suspense>
    </div>
  );
}
