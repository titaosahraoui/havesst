import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import { BagLink } from "./bag-link";
import { CollectionNavigation, CollectionNavigationFallback } from "./collection-navigation";
import { Wordmark } from "./wordmark";

export function SiteHeader() {
  return (
    <header className="storefront-header sticky top-0 z-50 shrink-0 bg-hv-green-ink pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-white [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-white">
      <div className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)_auto] grid-rows-[var(--storefront-header-main-height)_var(--storefront-header-collections-height)] items-center md:grid-cols-[auto_minmax(0,1fr)_auto] md:grid-rows-[var(--storefront-header-main-height)]">
        <Link href="/" aria-label="HOVEST home" className="col-start-1 row-start-1 ml-5 flex min-h-11 w-fit items-center text-base md:ml-10">
          <Wordmark />
        </Link>
        <Suspense fallback={<CollectionNavigationFallback />}>
          <CatalogueNavigation />
        </Suspense>
        <div className="col-start-2 row-start-1 mr-5 flex justify-end md:col-start-3 md:mr-10">
          <BagLink />
        </div>
      </div>
    </header>
  );
}

async function CatalogueNavigation() {
  await connection(); // Only collections with active products are available to browse.
  const { data, error } = await createPublicClient()
    .from("categories")
    .select("name, slug, products!inner()")
    .eq("products.status", "active")
    .order("sort_order")
    .order("name");

  return <CollectionNavigation categories={data ?? []} unavailable={!!error} />;
}
