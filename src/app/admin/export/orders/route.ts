import { requireAdmin } from "@/lib/auth";
import { orderStatusMeta, callOutcomeMeta, riskFlagMeta } from "@/lib/admin/labels";
import { orderFilters, orderSearchOr } from "@/lib/admin/order-filters";
import type { CallOutcome, CourierId, RiskFlag } from "@/types/database";

const MAX_ROWS = 5000;
const COURIER_NAMES: Record<CourierId, string> = { yalidine: "Yalidine", zr: "ZR Express", noest: "NOEST Express", test: "Test courier" };

// Semicolons + UTF-8 BOM: opens straight in Excel with French/Arabic settings
// (and in Google Sheets), keeping Arabic names readable.
const SEP = ";";
const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Neutralise spreadsheet formulas typed into checkout fields (CSV injection).
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const da = (cents: number) => Math.round(cents / 100);
const algiersTime = new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Algiers", dateStyle: "short", timeStyle: "short" });

export async function GET(request: Request) {
  const { supabase } = await requireAdmin();
  const { status, q } = orderFilters(Object.fromEntries(new URL(request.url).searchParams));

  let query = supabase
    .from("orders")
    .select("reference, created_at, status, customer_name, customer_phone, customer_email, wilaya_code, wilaya_name, commune_name, delivery_type, address_line1, address_line2, notes, admin_note, subtotal_cents, shipping_cents, total_cents, call_count, courier, courier_tracking, courier_status, last_call_outcome, risk_flags, order_items(product_name, variant_label, sku, quantity)")
    .order("created_at", { ascending: false })
    .limit(MAX_ROWS);
  if (status) query = query.eq("status", status);
  if (q) query = query.or(orderSearchOr(q));
  const { data, error } = await query;
  if (error) return new Response("Export failed. Please try again.", { status: 500 });

  const header = [
    "Reference", "Date", "Status", "Customer", "Phone", "Email",
    "Wilaya code", "Wilaya", "Commune", "Delivery", "Address", "Address 2",
    "Items", "Subtotal (DA)", "Delivery (DA)", "Total to collect (DA)",
    "Calls", "Last call", "Warnings", "Courier", "Tracking", "Courier status", "Customer note", "Team note",
  ];
  const rows = (data ?? []).map((o) => {
    const items = (o.order_items as unknown as { product_name: string; variant_label: string | null; sku: string | null; quantity: number }[])
      .map((i) => `${i.quantity} x ${i.product_name}${i.variant_label ? ` (${i.variant_label})` : ""}${i.sku ? ` [${i.sku}]` : ""}`)
      .join(" | ");
    return [
      o.reference,
      algiersTime.format(new Date(o.created_at)),
      orderStatusMeta[o.status].label,
      o.customer_name,
      o.customer_phone,
      o.customer_email,
      String(o.wilaya_code).padStart(2, "0"),
      o.wilaya_name,
      o.commune_name,
      o.delivery_type === "home" ? "Home" : "Stop-desk",
      o.address_line1,
      o.address_line2,
      items,
      da(o.subtotal_cents),
      da(o.shipping_cents),
      da(o.total_cents),
      o.call_count,
      o.last_call_outcome ? callOutcomeMeta[o.last_call_outcome as CallOutcome].label : "",
      (o.risk_flags as RiskFlag[]).map((f) => riskFlagMeta[f].label).join(", "),
      o.courier ? COURIER_NAMES[o.courier] : "",
      o.courier_tracking,
      o.courier_status,
      o.notes,
      o.admin_note,
    ];
  });

  const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(SEP)).join("\r\n");
  const day = new Date().toISOString().slice(0, 10);
  const name = `hovest-orders-${status ?? "all"}-${day}.csv`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
