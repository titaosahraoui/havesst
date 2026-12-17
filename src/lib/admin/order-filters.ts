import { ORDER_STATUSES } from "@/lib/admin/labels";
import { cleanSearch } from "@/lib/admin/search";
import type { OrderStatus } from "@/types/database";

// Shared by the orders list, the CSV export and the delivery slips,
// so all three show the same orders for the same URL.
export function orderFilters(params: Record<string, string | string[] | undefined>) {
  const status = ORDER_STATUSES.includes(params.status as OrderStatus) ? (params.status as OrderStatus) : null;
  const q = cleanSearch(params.q);
  return { status, q };
}

export function orderSearchOr(q: string) {
  return `reference.ilike.%${q}%,customer_name.ilike.%${q}%,customer_phone.ilike.%${q}%`;
}

export function filterQuery(status: OrderStatus | null, q: string) {
  const sp = new URLSearchParams();
  if (status) sp.set("status", status);
  if (q) sp.set("q", q);
  const s = sp.toString();
  return s ? `?${s}` : "";
}
