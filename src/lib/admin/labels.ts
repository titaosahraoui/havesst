import type { CallOutcome, DeliveryType, NotificationStatus, OrderStatus, ProductStatus, RiskFlag } from "@/types/database";

export const ORDER_STATUSES: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered", "returned", "cancelled"];

export const orderStatusMeta: Record<OrderStatus, { label: string; className: string; hint: string }> = {
  pending: { label: "Pending", className: "bg-amber-100 text-amber-900", hint: "New order: call the customer to confirm" },
  confirmed: { label: "Confirmed", className: "bg-emerald-100 text-emerald-900", hint: "Customer confirmed by phone" },
  processing: { label: "Preparing", className: "bg-sky-100 text-sky-900", hint: "Being packed" },
  shipped: { label: "Shipped", className: "bg-indigo-100 text-indigo-900", hint: "Handed to the courier" },
  delivered: { label: "Delivered", className: "bg-hv-green text-white", hint: "Delivered and paid (COD)" },
  returned: { label: "Returned", className: "bg-orange-100 text-orange-900", hint: "Refused at the door or sent back: items returned to stock" },
  cancelled: { label: "Cancelled", className: "bg-red-100 text-red-900", hint: "Cancelled: items returned to stock" },
};

// The usual next step for each status, shown as the primary button.
export const nextOrderStatus: Partial<Record<OrderStatus, OrderStatus>> = {
  pending: "confirmed",
  confirmed: "processing",
  processing: "shipped",
  shipped: "delivered",
};

// Order is closed: stock already returned, status can't change any more.
export const isClosedStatus = (s: OrderStatus) => s === "cancelled" || s === "returned";

export const CALL_OUTCOMES: CallOutcome[] = ["answered", "no_answer", "refused", "wrong_number"];

export const callOutcomeMeta: Record<CallOutcome, { label: string; className: string }> = {
  answered: { label: "Answered", className: "bg-emerald-100 text-emerald-900" },
  no_answer: { label: "No answer", className: "bg-amber-100 text-amber-900" },
  refused: { label: "Refused", className: "bg-red-100 text-red-900" },
  wrong_number: { label: "Wrong number", className: "bg-zinc-200 text-zinc-800" },
};

export const riskFlagMeta: Record<RiskFlag, { label: string; hint: string }> = {
  duplicate: { label: "Duplicate", hint: "This phone placed another order in the last 24 hours." },
  previous_refusal: { label: "Refused before", hint: "This phone refused a delivery or a confirmation call before." },
  previous_cancel: { label: "Cancelled before", hint: "This phone has cancelled orders." },
};

export const productStatusMeta: Record<ProductStatus, { label: string; className: string }> = {
  draft: { label: "Draft", className: "bg-muted text-muted-foreground" },
  active: { label: "Active", className: "bg-emerald-100 text-emerald-900" },
  archived: { label: "Archived", className: "bg-zinc-200 text-zinc-700" },
};

export const notificationMeta: Record<NotificationStatus, { label: string; className: string }> = {
  pending: { label: "Email pending", className: "bg-muted text-muted-foreground" },
  sent: { label: "Email sent", className: "bg-emerald-50 text-emerald-800" },
  failed: { label: "Email failed", className: "bg-red-100 text-red-900" },
};

export const deliveryLabel: Record<DeliveryType, string> = {
  home: "Home delivery",
  desk: "Stop-desk",
};

const dateFmt = new Intl.DateTimeFormat("fr-DZ", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Algiers" });
const dayFmt = new Intl.DateTimeFormat("fr-DZ", { day: "2-digit", month: "short", timeZone: "Africa/Algiers" });

export const formatDateTime = (iso: string) => dateFmt.format(new Date(iso));
export const formatDay = (iso: string) => dayFmt.format(new Date(iso));
