import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Pagination } from "@/components/admin/pagination";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/admin/labels";
import { cleanSearch, pageParam } from "@/lib/admin/search";
import { formatMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Customers" };

const PAGE_SIZE = 25;

export default async function AdminCustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  const params = await searchParams;
  const q = cleanSearch(params.q);
  const page = pageParam(params.page);
  const supabase = await createClient();

  let query = supabase
    .from("customer_stats")
    .select("*", { count: "exact" })
    .order("last_order_at", { ascending: false, nullsFirst: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`full_name.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`);
  const { data: customers, count, error } = await query;

  return (
    <>
      <PageHeader title="Customers" description="Everyone who has ordered, by phone number. Click a customer to see their orders." />
      <form className="relative mb-4 w-full sm:w-72" action="/admin/customers">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input name="q" defaultValue={q} placeholder="Name, phone or email" className="h-10 bg-white pl-9" />
      </form>
      <div className="overflow-hidden rounded-2xl border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead>Wilaya</TableHead>
              <TableHead className="text-right">Orders</TableHead>
              <TableHead className="text-right">Total spent</TableHead>
              <TableHead>Last order</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {error ? (
              <TableRow><TableCell colSpan={5} className="py-10 text-center text-destructive">Couldn&apos;t load customers.</TableCell></TableRow>
            ) : !customers?.length ? (
              <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">{q ? "No customers match." : "No customers yet."}</TableCell></TableRow>
            ) : (
              customers.map((c) => (
                <TableRow key={c.id} className="relative">
                  <TableCell>
                    <Link href={`/admin/orders?q=${encodeURIComponent(c.phone)}`} className="font-medium after:absolute after:inset-0">{c.full_name}</Link>
                    <div className="font-mono text-xs text-muted-foreground">{c.phone}{c.email ? ` · ${c.email}` : ""}</div>
                  </TableCell>
                  <TableCell>{c.wilaya_code ? `${String(c.wilaya_code).padStart(2, "0")} ${c.wilaya_name}` : "-"}</TableCell>
                  <TableCell className="text-right tabular-nums">{c.orders_count}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatMoney(c.total_spent_cents)}</TableCell>
                  <TableCell className="text-muted-foreground">{c.last_order_at ? formatDateTime(c.last_order_at) : "-"}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} hrefFor={(p) => `/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`} />
    </>
  );
}
