import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Phone } from "lucide-react";
import { OrderActions, OrderNoteForm, ResendEmailButton } from "@/components/admin/orders/order-actions";
import { StatusPill } from "@/components/admin/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deliveryLabel, formatDateTime, notificationMeta, orderStatusMeta } from "@/lib/admin/labels";
import { formatMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import type { OrderItem } from "@/types/database";

export const metadata: Metadata = { title: "Order" };

export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: order } = await supabase.from("orders").select("*, order_items(*)").eq("id", id).maybeSingle();
  if (!order) notFound();

  const items = (order as typeof order & { order_items: OrderItem[] }).order_items;
  const money = (c: number) => formatMoney(c, order.currency);
  const status = orderStatusMeta[order.status];
  const phoneIntl = order.customer_phone.replace(/^0/, "213");

  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Orders
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-3xl font-bold">{order.reference}</h1>
            <StatusPill {...status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{formatDateTime(order.created_at)} · {status.hint}</p>
        </div>
        <OrderActions orderId={order.id} status={order.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="rounded-2xl">
            <CardHeader><CardTitle>Items</CardTitle></CardHeader>
            <CardContent className="divide-y">
              {items.map((i) => (
                <div key={i.id} className="flex justify-between gap-4 py-3 first:pt-0">
                  <div>
                    <p className="font-medium">{i.quantity} × {i.product_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {i.variant_label}{i.sku ? <span className="ml-2 font-mono text-xs">{i.sku}</span> : null}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-semibold">{money(i.line_total_cents)}</p>
                    <p className="text-xs text-muted-foreground">{money(i.unit_price_cents)} each</p>
                  </div>
                </div>
              ))}
              <div className="space-y-1 pt-4 text-sm tabular-nums">
                <div className="flex justify-between"><span>Subtotal</span><span>{money(order.subtotal_cents)}</span></div>
                <div className="flex justify-between"><span>Delivery ({deliveryLabel[order.delivery_type]})</span><span>{money(order.shipping_cents)}</span></div>
                <div className="flex justify-between pt-2 text-base font-bold"><span>To collect (COD)</span><span>{money(order.total_cents)}</span></div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader><CardTitle>Team note</CardTitle></CardHeader>
            <CardContent>
              <OrderNoteForm orderId={order.id} initialNote={order.admin_note ?? ""} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="rounded-2xl">
            <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-base font-semibold">{order.customer_name}</p>
              <div className="flex flex-wrap gap-2">
                <a href={`tel:${order.customer_phone}`} className="inline-flex items-center gap-1.5 rounded-full bg-hv-green px-3.5 py-1.5 font-mono text-sm text-white">
                  <Phone className="size-3.5" /> {order.customer_phone}
                </a>
                <a href={`https://wa.me/${phoneIntl}`} target="_blank" rel="noreferrer" className="rounded-full border px-3.5 py-1.5 text-sm hover:bg-muted">WhatsApp</a>
              </div>
              {order.customer_email ? <p className="text-muted-foreground">{order.customer_email}</p> : null}
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader><CardTitle>Delivery</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-semibold">{deliveryLabel[order.delivery_type]}</p>
              <p>{String(order.wilaya_code).padStart(2, "0")} {order.wilaya_name}, {order.commune_name}</p>
              {order.address_line1 ? <p>{order.address_line1}</p> : null}
              {order.address_line2 ? <p className="text-muted-foreground">{order.address_line2}</p> : null}
              {order.notes ? <p className="mt-3 rounded-lg bg-muted p-3 italic">“{order.notes}”</p> : null}
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader><CardTitle>Notification email</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <StatusPill {...notificationMeta[order.notification_status]} />
              {order.notified_at ? <p className="text-muted-foreground">Sent {formatDateTime(order.notified_at)}</p> : null}
              {order.notification_error ? <p className="text-destructive">{order.notification_error}</p> : null}
              <ResendEmailButton orderId={order.id} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
