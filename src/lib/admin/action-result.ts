export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

const known: Record<string, string> = {
  NOT_AUTHORIZED: "You don't have permission to do this.",
  OWNER_ONLY: "Only the store admin can do this.",
  "42501": "Only the store admin can do this.",
  ORDER_NOT_FOUND: "This order no longer exists.",
  ORDER_CANCELLED: "This order is closed (cancelled or returned) and can't be changed.",
  "23505": "That value is already used (SKU or slug must be unique).",
  "23503": "This item is still used elsewhere and can't be deleted.",
};

export const OWNER_ONLY = { ok: false as const, error: "Only the store admin can do this." };

// Turns a Supabase/Postgres error into a sentence for a toast.
export function dbError(error: { message?: string; code?: string } | null | undefined, fallback = "Something went wrong. Please try again.") {
  if (!error) return fallback;
  return known[error.code ?? ""] ?? known[(error.message ?? "").split(":")[0]] ?? fallback;
}
