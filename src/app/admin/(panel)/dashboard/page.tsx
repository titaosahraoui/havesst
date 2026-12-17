import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, MailWarning, PackageOpen, PhoneCall } from "lucide-react";
import { RevenueChart } from "@/components/admin/dashboard/revenue-chart";
import { PageHeader } from "@/components/admin/page-header";
import { StatusPill } from "@/components/admin/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime, orderStatusMeta } from "@/lib/admin/labels";
import { formatMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const supabase = await createClient();
  const [{ data: stats, error }, { data: recent }] = await Promise.all([
    supabase.rpc("admin_dashboard", { p_days: 30 }),
    supabase
      .from("orders")
      .select("id, reference, customer_name, wilaya_name, total_cents, currency, status, created_at")
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  if (error || !stats) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <p className="text-destructive">Couldn&apos;t load the dashboard. Have you run supabase/migrations/0003_admin.sql?</p>
      </>
    );
  }

  const todo = [
    { n: stats.pending, label: "to confirm by phone", href: "/admin/orders?status=pending", icon: PhoneCall, tone: "bg-amber-50 text-amber-900" },
    { n: stats.to_ship, label: "to prepare & ship", href: "/admin/orders?status=confirmed", icon: PackageOpen, tone: "bg-sky-50 text-sky-900" },
    { n: stats.low_stock, label: "variants low on stock", href: "/admin/inventory", icon: AlertTriangle, tone: "bg-orange-50 text-orange-900" },
    { n: stats.failed_emails, label: "order emails failed", href: "/admin/orders", icon: MailWarning, tone: "bg-red-50 text-red-900" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Last 30 days. Cancelled orders don't count toward revenue." />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Revenue (30 days)" value={formatMoney(stats.revenue_cents)} />
        <Stat label="Orders (30 days)" value={String(stats.orders)} />
        <Stat label="Products on sale" value={String(stats.active_products)} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {todo.map((t) => (
          <Link key={t.label} href={t.href} className={cn("flex items-center gap-3 rounded-2xl p-4 transition-opacity hover:opacity-80", t.n ? t.tone : "bg-white text-muted-foreground")}>
            <t.icon className="size-5 shrink-0" />
            <span><span className="text-2xl font-bold tabular-nums">{t.n}</span> <span className="text-sm">{t.label}</span></span>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="rounded-2xl">
          <CardHeader><CardTitle>Daily revenue</CardTitle></CardHeader>
          <CardContent><RevenueChart data={stats.daily} /></CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader><CardTitle>Top wilayas</CardTitle></CardHeader>
          <CardContent>
            {stats.top_wilayas.length ? (
              <ol className="space-y-2 text-sm">
                {stats.top_wilayas.map((w) => (
                  <li key={w.wilaya_code} className="flex justify-between">
                    <span><span className="mr-2 font-mono text-xs text-muted-foreground">{String(w.wilaya_code).padStart(2, "0")}</span>{w.wilaya_name}</span>
                    <span className="tabular-nums">{w.orders} order{w.orders === 1 ? "" : "s"}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">No orders yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-2xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Latest orders</CardTitle>
          <Link href="/admin/orders" className="text-sm text-hv-green hover:underline">All orders</Link>
        </CardHeader>
        <CardContent className="divide-y">
          {recent?.length ? (
            recent.map((o) => (
              <Link key={o.id} href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-muted/40">
                <span className="flex items-center gap-3">
                  <span className="font-mono font-semibold text-hv-green">{o.reference}</span>
                  <span>{o.customer_name}</span>
                  <span className="text-sm text-muted-foreground">{o.wilaya_name}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-sm text-muted-foreground">{formatDateTime(o.created_at)}</span>
                  <span className="font-semibold tabular-nums">{formatMoney(o.total_cents, o.currency)}</span>
                  <StatusPill {...orderStatusMeta[o.status]} />
                </span>
              </Link>
            ))
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">No orders yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
