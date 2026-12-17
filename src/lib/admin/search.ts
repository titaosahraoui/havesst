// Makes free text safe to embed in a PostgREST `or=(...)` filter.
export function cleanSearch(q: unknown) {
  return typeof q === "string" ? q.replace(/[,()*%\\]/g, " ").trim().slice(0, 80) : "";
}

export function pageParam(p: unknown) {
  const n = typeof p === "string" ? Number.parseInt(p, 10) : 1;
  return Number.isFinite(n) && n > 0 ? n : 1;
}
