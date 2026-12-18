"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { Search } from "lucide-react";
import { ProductCards, type ProductCardData } from "@/components/products/product-cards";
import { browseHref, readBrowseFilters, type BrowseFilters } from "@/lib/store/browse-filters";

type AvailableVariant = { size: string | null; color: string | null };
export type CatalogueProduct = ProductCardData & {
  variants: AvailableVariant[];
  images: { color: string | null; src: string; alt: string }[];
};

function availableOptions(variants: AvailableVariant[], dimension: "size" | "color", otherValue: string) {
  const otherDimension = dimension === "size" ? "color" : "size";
  const values = variants.filter((variant) => !otherValue || variant[otherDimension] === otherValue)
    .map((variant) => variant[dimension]).filter((value): value is string => Boolean(value));
  const sizes = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "One size"];
  return [...new Set(values)].sort((a, b) => {
    if (dimension === "size") {
      const rankA = sizes.includes(a) ? sizes.indexOf(a) : sizes.length;
      const rankB = sizes.includes(b) ? sizes.indexOf(b) : sizes.length;
      if (rankA !== rankB) return rankA - rankB;
    }
    return a.localeCompare(b, "en", { numeric: true });
  });
}

function VariantFilter({ label, allLabel, value, options, onChange }: { label: string; allLabel: string; value: string; options: string[]; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="min-w-0 text-sm font-medium">
      <label htmlFor={id} className="block">{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 h-12 w-full rounded-full border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-hv-green">
        <option value="">{allLabel}</option>
        {value && !options.includes(value) && <option value={value} disabled>{value} (unavailable)</option>}
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </div>
  );
}

export function CatalogueBrowser({ products }: { products: CatalogueProduct[] }) {
  const searchId = useId();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlKey = searchParams.toString();
  const [previousUrl, setPreviousUrl] = useState(urlKey);
  const [filters, setFilters] = useState(() => readBrowseFilters(searchParams));

  // Update immediately during input, and restore the URL's selections on navigation.
  if (urlKey !== previousUrl) {
    setPreviousUrl(urlKey);
    setFilters(readBrowseFilters(searchParams));
  }

  function updateFilters(next: BrowseFilters) {
    setFilters(next);
    window.history.replaceState(null, "", browseHref(pathname, next));
  }

  const query = filters.q.trim().toLowerCase();
  const nameMatches = products.filter((product) => product.name.toLowerCase().includes(query));
  const variants = nameMatches.flatMap((product) => product.variants);
  const sizes = availableOptions(variants, "size", filters.color);
  const colours = availableOptions(variants, "color", filters.size);
  const hasFilters = Boolean(filters.q || filters.size || filters.color);
  const hasVariantFilter = Boolean(filters.size || filters.color);
  const listingHref = browseHref(pathname, filters);
  const matches = nameMatches.flatMap((product) => {
    const variant = product.variants.find((variant) => (!filters.size || variant.size === filters.size) && (!filters.color || variant.color === filters.color));
    if (hasVariantFilter && !variant) return [];

    const params = new URLSearchParams();
    if (listingHref !== "/products") params.set("from", listingHref);
    if (hasVariantFilter && variant?.color) params.set("color", variant.color);
    const search = params.toString();
    const cover = hasVariantFilter && variant?.color
      ? product.images.find((image) => image.color === variant.color) ?? product.images.find((image) => !image.color)
      : product.images[0];
    return [{ ...product, image: cover?.src, imageAlt: cover?.alt || product.name, href: `/products/${product.slug}${search ? `?${search}` : ""}` }];
  });

  function clearFilters() {
    updateFilters({ q: "", size: "", color: "" });
  }

  return (
    <section aria-label="Product results" className="mt-8">
      <div className="grid grid-cols-2 gap-3 border-y border-border py-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-4">
        <div className="col-span-2 min-w-0 text-sm font-medium md:col-span-1">
          <label htmlFor={searchId} className="block">Search products</label>
          <div className="relative mt-2">
            <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input id={searchId} type="search" value={filters.q} onChange={(event) => updateFilters({ ...filters, q: event.target.value })} placeholder="Search by name" className="h-12 w-full rounded-full border bg-background pl-10 pr-4 text-base focus-visible:outline-2 focus-visible:outline-hv-green" />
          </div>
        </div>
        <VariantFilter label="Size" allLabel="All sizes" value={filters.size} options={sizes} onChange={(size) => updateFilters({ ...filters, size })} />
        <VariantFilter label="Colour" allLabel="All colours" value={filters.color} options={colours} onChange={(color) => updateFilters({ ...filters, color })} />
      </div>
      <div className="mt-5 flex min-h-11 items-center justify-between gap-4">
        <p role="status" className="text-sm text-muted-foreground">{matches.length} {matches.length === 1 ? "product" : "products"}</p>
        {hasFilters && <button type="button" className="min-h-11 text-sm font-semibold text-hv-green underline underline-offset-4" onClick={clearFilters}>Clear all filters</button>}
      </div>
      {matches.length ? <ProductCards products={matches} /> : (
        <p className="py-12 text-center text-muted-foreground">{hasFilters ? "No matching products. Try changing or clearing your filters." : "No products available yet."}</p>
      )}
    </section>
  );
}
