export type BrowseFilters = { q: string; size: string; color: string };

export function readBrowseFilters(params: Pick<URLSearchParams, "get">): BrowseFilters {
  return { q: params.get("q") ?? "", size: params.get("size") ?? "", color: params.get("color") ?? "" };
}

export function browseHref(pathname: string, filters: BrowseFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function isBrowsePath(pathname: string) {
  return pathname === "/products" || /^\/categories\/[a-z0-9-]+$/.test(pathname);
}

// Only allow catalogue destinations from an inbound product link.
export function browseReturnHref(from: string | null | undefined) {
  const [pathname, query] = (from ?? "").split("?");
  return isBrowsePath(pathname) ? browseHref(pathname, readBrowseFilters(new URLSearchParams(query))) : "/products";
}
