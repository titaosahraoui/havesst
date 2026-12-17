import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { PrintButton } from "@/components/admin/orders/print-button";
import { requireAdmin } from "@/lib/auth";
import { orderStatusMeta } from "@/lib/admin/labels";
import { filterQuery, orderFilters, orderSearchOr } from "@/lib/admin/order-filters";
import { formatMoney } from "@/lib/money";
import type { OrderStatus } from "@/types/database";

export const metadata: Metadata = { title: "Delivery slips", robots: { index: false } };

const MAX_SLIPS = 100;
const dayFmt = new Intl.DateTimeFormat("fr-DZ", { dateStyle: "short", timeZone: "Africa/Algiers" });

type SlipOrder = {
  id: string;
  reference: string;
  created_at: string;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  wilaya_code: number;
  wilaya_name: string;
  commune_name: string;
  delivery_type: "home" | "desk";
  address_line1: string | null;
  address_line2: string | null;
  notes: string | null;
  total_cents: number;
  currency: string;
  order_items: { product_name: string; variant_label: string | null; sku: string | null; quantity: number }[];
};

// /admin/print/slips?ids=<uuid>,<uuid>   specific orders
// /admin/print/slips?status=confirmed    every order with that status (default: confirmed)
export default async function SlipsPage({ searchParams }: PageProps<"/admin/print/slips">) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;
  const ids = z.array(z.uuid()).max(MAX_SLIPS).safeParse(
    typeof params.ids === "string" ? params.ids.split(",").filter(Boolean) : [],
  );
  const filters = orderFilters(params);
  const byIds = ids.success && ids.data.length > 0;
  const status: OrderStatus | null = byIds ? null : (filters.status ?? "confirmed");

  let query = supabase
    .from("orders")
    .select("id, reference, created_at, status, customer_name, customer_phone, wilaya_code, wilaya_name, commune_name, delivery_type, address_line1, address_line2, notes, total_cents, currency, order_items(product_name, variant_label, sku, quantity)")
    .order("created_at", { ascending: true })
    .limit(MAX_SLIPS);
  if (byIds) query = query.in("id", ids.data);
  else {
    if (status) query = query.eq("status", status);
    if (filters.q) query = query.or(orderSearchOr(filters.q));
  }
  const [{ data }, { data: settings }] = await Promise.all([
    query,
    supabase.from("store_settings").select("store_name, contact_phone").eq("id", 1).maybeSingle(),
  ]);
  const orders = (data ?? []) as unknown as SlipOrder[];
  const backHref = byIds && ids.data.length === 1 ? `/admin/orders/${ids.data[0]}` : `/admin/orders${filterQuery(filters.status, filters.q)}`;

  return (
    <div className="min-h-svh bg-[#f7f7f5] print:bg-white">
      <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-4 p-6 print:hidden">
        <div>
          <h1 className="text-xl font-semibold">
            {orders.length} delivery slip{orders.length === 1 ? "" : "s"}
            {status ? <span className="font-normal text-muted-foreground"> · {orderStatusMeta[status].label} orders</span> : null}
          </h1>
          <p className="text-sm text-muted-foreground">Two slips per A4 page. Cut along each border and tape one slip to each parcel.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href={backHref} className="text-sm text-muted-foreground hover:text-foreground">Back</Link>
          {orders.length ? <PrintButton label="Print slips" /> : null}
        </div>
      </div>

      {orders.length ? (
        <div className="mx-auto max-w-[210mm] print:max-w-none">
          {orders.map((o) => (
            <Slip key={o.id} order={o} storeName={settings?.store_name ?? "HOVEST"} storePhone={settings?.contact_phone ?? null} />
          ))}
        </div>
      ) : (
        <p className="mx-auto max-w-[210mm] px-6 text-muted-foreground">No orders to print. Confirm some orders first, or pick another status.</p>
      )}
    </div>
  );
}

function Slip({ order, storeName, storePhone }: { order: SlipOrder; storeName: string; storePhone: string | null }) {
  const units = order.order_items.reduce((n, i) => n + i.quantity, 0);
  return (
    <section className="slip mb-6 flex h-[134mm] flex-col border-2 border-black bg-white p-[7mm] text-black print:mb-0 print:break-inside-avoid">
      <header className="flex items-start justify-between border-b-2 border-black pb-3">
        <div>
          <p className="text-[11px] uppercase tracking-widest">From</p>
          <p className="text-lg font-bold">{storeName}</p>
          {storePhone ? <p className="text-sm">{storePhone}</p> : null}
        </div>
        <div className="text-right">
          <p className="font-mono text-3xl font-bold">{order.reference}</p>
          <p className="text-sm">{dayFmt.format(new Date(order.created_at))} · {order.delivery_type === "home" ? "Home delivery" : "Stop-desk"}</p>
        </div>
      </header>

      <div className="grid flex-1 grid-cols-[1.3fr_1fr] gap-6 py-4">
        <div className="space-y-1">
          <p className="text-[11px] uppercase tracking-widest">To</p>
          <p className="text-2xl font-bold leading-tight">{order.customer_name}</p>
          <p className="font-mono text-2xl font-bold">{order.customer_phone.replace(/(\d{4})(\d{2})(\d{2})(\d{2})/, "$1 $2 $3 $4")}</p>
          <p className="pt-2 text-lg font-semibold">
            {String(order.wilaya_code).padStart(2, "0")} · {order.wilaya_name}
          </p>
          <p className="text-lg">{order.commune_name}</p>
          {order.delivery_type === "home" ? (
            <>
              {order.address_line1 ? <p>{order.address_line1}</p> : null}
              {order.address_line2 ? <p>{order.address_line2}</p> : null}
            </>
          ) : (
            <p className="font-medium">Pick up at the courier&apos;s stop-desk</p>
          )}
          {order.notes ? <p className="pt-2 text-sm italic">Note: {order.notes}</p> : null}
        </div>

        <div className="flex flex-col">
          <p className="text-[11px] uppercase tracking-widest">Contents ({units} item{units === 1 ? "" : "s"})</p>
          <ul className="mt-1 space-y-0.5 text-sm">
            {order.order_items.map((i, idx) => (
              <li key={idx}>
                {i.quantity} × {i.product_name}
                {i.variant_label ? ` · ${i.variant_label}` : ""}
                {i.sku ? <span className="block font-mono text-[10px]">{i.sku}</span> : null}
              </li>
            ))}
          </ul>
          <div className="mt-auto border-2 border-black p-3 text-center">
            <p className="text-[11px] uppercase tracking-widest">Cash on delivery · À encaisser</p>
            <p className="text-3xl font-bold">{formatMoney(order.total_cents, order.currency)}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
