import type { Metadata } from "next";
import Link from "next/link";
import { Download, Printer, Search, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Pagination } from "@/components/admin/pagination";
import { StatusPill } from "@/components/admin/status-badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ORDER_STATUSES, callOutcomeMeta, formatDateTime, notificationMeta, orderStatusMeta, riskFlagMeta } from "@/lib/admin/labels";
import { filterQuery, orderFilters, orderSearchOr } from "@/lib/admin/order-filters";
import { pageParam } from "@/lib/admin/search";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders" };

const PAGE_SIZE = 25;

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const params = await searchParams;
  const { status, q } = orderFilters(params);
  const page = pageParam(params.page);
  const supabase = await createClient();

  let query = supabase
    .from("orders")
    .select("id, reference, created_at, customer_name, customer_phone, wilaya_code, wilaya_name, commune_name, delivery_type, total_cents, currency, status, notification_status, risk_flags, last_call_outcome, call_count", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status) query = query.eq("status", status);
  if (q) query = query.or(orderSearchOr(q));

  const [{ data: orders, count, error }, ...statusCounts] = await Promise.all([
    query,
    ...ORDER_STATUSES.map((s) => supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", s)),
  ]);
  const countFor = Object.fromEntries(ORDER_STATUSES.map((s, i) => [s, statusCounts[i].count ?? 0]));

  const href = (next: { status?: string | null; page?: number }) => {
    const sp = new URLSearchParams();
    const st = next.status === undefined ? status : next.status;
    if (st) sp.set("status", st);
    if (q) sp.set("q", q);
    if (next.page && next.page > 1) sp.set("page", String(next.page));
    const s = sp.toString();
    return `/admin/orders${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Orders" description="Cash-on-delivery orders. Call new customers to confirm, then move each order along.">
        <div className="flex flex-wrap gap-2">
          <a href={`/admin/export/orders${filterQuery(status, q)}`} className="inline-flex h-9 items-center gap-2 rounded-full border bg-white px-4 text-sm font-medium hover:bg-muted">
            <Download className="size-4" /> Export CSV
          </a>
          <Link
            href={`/admin/print/slips${filterQuery(status ?? "confirmed", q)}`}
            className="inline-flex h-9 items-center gap-2 rounded-full border bg-white px-4 text-sm font-medium hover:bg-muted"
            title={status ? `Slips for ${orderStatusMeta[status].label.toLowerCase()} orders` : "Slips for confirmed orders"}
          >
            <Printer className="size-4" /> Print slips{status ? "" : " (confirmed)"}
          </Link>
        </div>
      </PageHeader>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <nav className="flex flex-wrap gap-1.5" aria-label="Filter by status">
          <Link href={href({ status: null })} className={cn("rounded-full px-3.5 py-1.5 text-sm font-medium", !status ? "bg-hv-green text-white" : "bg-white hover:bg-muted")}>All</Link>
          {ORDER_STATUSES.map((s) => (
            <Link key={s} href={href({ status: s })} className={cn("rounded-full px-3.5 py-1.5 text-sm font-medium", status === s ? "bg-hv-green text-white" : "bg-white hover:bg-muted")}>
              {orderStatusMeta[s].label}
              <span className={cn("ml-1.5 tabular-nums", status === s ? "text-white/70" : "text-muted-foreground")}>{countFor[s]}</span>
            </Link>
          ))}
        </nav>
        <form className="relative w-full sm:w-72" action="/admin/orders">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="Reference, name or phone" className="h-10 bg-white pl-9" />
        </form>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Wilaya</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden lg:table-cell">Last call</TableHead>
              <TableHead className="hidden xl:table-cell">Email</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {error ? (
              <TableRow><TableCell colSpan={8} className="py-10 text-center text-destructive">Couldn&apos;t load orders.</TableCell></TableRow>
            ) : !orders?.length ? (
              <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">{q || status ? "No orders match these filters." : "No orders yet."}</TableCell></TableRow>
            ) : (
              orders.map((o) => (
                <TableRow key={o.id} className="relative">
                  <TableCell>
                    <Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold text-hv-green after:absolute after:inset-0">{o.reference}</Link>
                    {o.risk_flags.length ? (
                      <div className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-700" title={o.risk_flags.map((f) => riskFlagMeta[f].hint).join("\n")}>
                        <TriangleAlert className="size-3.5" />
                        {o.risk_flags.map((f) => riskFlagMeta[f].label).join(", ")}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(o.created_at)}</TableCell>
                  <TableCell>
                    <div className="font-medium">{o.customer_name}</div>
                    <div className="font-mono text-xs text-muted-foreground">{o.customer_phone}</div>
                  </TableCell>
                  <TableCell>
                    <div>{String(o.wilaya_code).padStart(2, "0")} {o.wilaya_name}</div>
                    <div className="text-xs text-muted-foreground">{o.commune_name} · {o.delivery_type === "home" ? "Home" : "Stop-desk"}</div>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatMoney(o.total_cents, o.currency)}</TableCell>
                  <TableCell><StatusPill {...orderStatusMeta[o.status]} /></TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {o.last_call_outcome ? (
                      <div className="flex items-center gap-1.5">
                        <StatusPill {...callOutcomeMeta[o.last_call_outcome]} />
                        {o.call_count > 1 ? <span className="text-xs text-muted-foreground">×{o.call_count}</span> : null}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Not called</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell"><StatusPill {...notificationMeta[o.notification_status]} /></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} hrefFor={(p) => href({ page: p })} />
    </>
  );
}
