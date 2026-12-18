"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { browseHref, browseReturnHref, isBrowsePath, readBrowseFilters, type BrowseFilters } from "@/lib/store/browse-filters";

type Category = { name: string; slug: string };

function revealCollection(rail: HTMLElement, link: HTMLAnchorElement) {
  const bounds = rail.getBoundingClientRect();
  const tab = link.getBoundingClientRect();
  // Scroll only the navigation, so focusing a collection never moves the page.
  if (tab.left < bounds.left) rail.scrollLeft += tab.left - bounds.left - 8;
  else if (tab.right > bounds.right) rail.scrollLeft += tab.right - bounds.right + 8;
}

export function CollectionNavigation({ categories, unavailable }: { categories: Category[]; unavailable: boolean }) {
  const status = unavailable ? "Collections unavailable" : categories.length === 0 ? "No collections yet" : undefined;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filters = isBrowsePath(pathname) ? readBrowseFilters(searchParams)
    : pathname.startsWith("/products/") ? readBrowseFilters(new URLSearchParams(browseReturnHref(searchParams.get("from")).split("?")[1])) : undefined;
  return <CollectionLinks categories={categories} pathname={pathname} filters={filters} status={status} />;
}

// Keep Shop all available while the catalogue or dynamic pathname is streaming.
export function CollectionNavigationFallback() {
  return <CollectionLinks categories={[]} status="Loading collections…" />;
}

function CollectionLinks({ categories, pathname, filters, status }: { categories: Category[]; pathname?: string; filters?: BrowseFilters; status?: string }) {
  const nav = useRef<HTMLElement>(null);
  const active = useRef<HTMLAnchorElement>(null);
  const links = [
    { href: "/products", label: "Shop all" },
    ...categories.map(({ name, slug }) => ({ href: `/categories/${slug}`, label: name })),
  ];

  useEffect(() => {
    const rail = nav.current;
    const link = active.current;
    if (!rail || !link) return;

    // Reveal the current collection after navigation and viewport changes.
    revealCollection(rail, link);
    const observer = new ResizeObserver(() => {
      const focused = document.activeElement;
      revealCollection(rail, focused instanceof HTMLAnchorElement && rail.contains(focused) ? focused : link);
    });
    observer.observe(rail);
    return () => observer.disconnect();
  }, [pathname, categories]);

  return (
    <nav ref={nav} aria-label="Shop navigation" data-lenis-prevent className="col-span-2 col-start-1 row-start-2 flex h-[var(--storefront-header-collections-height)] min-w-0 items-center gap-0.5 overflow-x-auto border-t border-white/15 px-3 py-1 [scrollbar-width:thin] md:col-span-1 md:col-start-2 md:row-start-1 md:mx-5 md:h-[var(--storefront-header-main-height)] md:border-0 md:px-2 md:[justify-content:safe_center] lg:gap-2">
      {links.map(({ href, label }) => (
        <Link
          key={href}
          href={filters ? browseHref(href, filters) : href}
          ref={pathname === href ? active : undefined}
          aria-current={pathname === href ? "page" : undefined}
          onFocus={(event) => {
            if (nav.current) revealCollection(nav.current, event.currentTarget);
          }}
          className="flex min-h-11 max-w-full shrink-0 items-center rounded-full px-2 text-center type-eyebrow text-[0.7rem] leading-tight tracking-[0.12em] [overflow-wrap:anywhere] text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline-offset-[-3px] aria-[current=page]:bg-hv-bone aria-[current=page]:text-hv-green-ink aria-[current=page]:focus-visible:outline-hv-green md:px-3"
        >
          {label}
        </Link>
      ))}
      {status && <span role="status" className="shrink-0 px-2 text-xs text-white/75">{status}</span>}
    </nav>
  );
}
