import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Ban, Phone, Printer, TriangleAlert } from "lucide-react";
import {
  BlockPhoneButton,
  CallLogger,
  OrderActions,
  OrderNoteForm,
  ResendEmailButton,
} from "@/components/admin/orders/order-actions";
import { StatusPill } from "@/components/admin/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  callOutcomeMeta,
  deliveryLabel,
  formatDateTime,
  isClosedStatus,
  notificationMeta,
  orderStatusMeta,
  riskFlagMeta,
} from "@/lib/admin/labels";
import { formatMoney } from "@/lib/money";
import { assignmentOptions } from "@/lib/admin/courier-assignment";
import { CourierCard } from "@/components/admin/orders/courier-card";
import { isOwner, requireAdmin } from "@/lib/auth";
import { COURIER_LABELS, configuredCouriers } from "@/lib/couriers";
import type { OrderItem } from "@/types/database";

export const metadata: Metadata = { title: "Order" };

export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { supabase, profile } = await requireAdmin();
  const { data: order } = await supabase.from("orders").select("*, order_items(*)").eq("id", id).maybeSingle();
  if (!order) notFound();

  const [{ data: calls }, { data: blocked }, { count: otherOrders }, { data: assignmentHistory }, options] = await Promise.all([
    supabase.from("order_calls").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    supabase.from("blocked_phones").select("phone, reason").eq("phone", order.customer_phone).maybeSingle(),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("customer_phone", order.customer_phone).neq("id", id),
    supabase.from("courier_assignment_history").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    assignmentOptions(order).catch(() => []),
  ]);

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
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/admin/print/slips?ids=${order.id}`} className="inline-flex h-9 items-center gap-2 rounded-full border bg-white px-4 text-sm font-medium hover:bg-muted">
            <Printer className="size-4" /> Print slip
          </Link>
          <OrderActions orderId={order.id} status={order.status} />
        </div>
      </div>

      {blocked || order.risk_flags.length > 0 ? (
        <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          {blocked ? (
            <p className="flex items-start gap-2 font-semibold text-red-800">
              <Ban className="mt-0.5 size-4 shrink-0" />
              This number is blocked{blocked.reason ? `: ${blocked.reason}` : ""}. It can&apos;t place new orders.
            </p>
          ) : null}
          {order.risk_flags.map((flag) => (
            <p key={flag} className="flex items-start gap-2">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <span><strong>{riskFlagMeta[flag].label}.</strong> {riskFlagMeta[flag].hint}</span>
            </p>
          ))}
        </div>
      ) : null}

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
            <CardHeader><CardTitle>Confirmation calls</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-sm">
              {isClosedStatus(order.status) ? null : <CallLogger orderId={order.id} />}
              {calls?.length ? (
                <ol className="space-y-2 border-t pt-3">
                  {calls.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <StatusPill {...callOutcomeMeta[c.outcome]} />
                      <span className="text-xs text-muted-foreground">{formatDateTime(c.created_at)}</span>
                      {c.note ? <span className="w-full text-muted-foreground">{c.note}</span> : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-muted-foreground">No calls logged yet.</p>
              )}
            </CardContent>
          </Card>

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
              {otherOrders ? (
                <Link href={`/admin/orders?q=${order.customer_phone}`} className="block text-hv-green underline-offset-4 hover:underline">
                  {otherOrders} other order{otherOrders > 1 ? "s" : ""} from this number
                </Link>
              ) : (
                <p className="text-muted-foreground">First order from this number</p>
              )}
              <BlockPhoneButton phone={order.customer_phone} blocked={Boolean(blocked)} canUnblock={isOwner(profile.role)} />
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader><CardTitle>Delivery</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-semibold">{deliveryLabel[order.delivery_type]}</p>
              {order.requested_courier ? <p>Requested courier: {COURIER_LABELS[order.requested_courier]}</p> : null}
              {order.assigned_courier ? <p>Assigned courier: {COURIER_LABELS[order.assigned_courier]}</p> : null}
              {order.assigned_courier ? <p>Saved provider estimate: {order.assigned_provider_cost_cents === null ? "Unavailable" : money(order.assigned_provider_cost_cents)}</p> : null}
              {order.assigned_desk ? <p>Assigned pickup agency: {order.assigned_desk.name}, {order.assigned_desk.address}</p> : null}
              {order.requested_desk ? (
                <div className="my-2 rounded-lg bg-muted p-3">
                  <p>Pickup agency: <span className="font-semibold">{order.requested_desk.name}</span></p>
                  <p>{order.requested_desk.address}, {order.requested_desk.communeName}</p>
                  <p className="text-muted-foreground">Agency ID: {order.requested_desk.id}</p>
                </div>
              ) : null}
              <p>{String(order.wilaya_code).padStart(2, "0")} {order.wilaya_name}, {order.commune_name}</p>
              {order.address_line1 ? <p>{order.address_line1}</p> : null}
              {order.address_line2 ? <p className="text-muted-foreground">{order.address_line2}</p> : null}
              {order.notes ? <p className="mt-3 rounded-lg bg-muted p-3 italic">“{order.notes}”</p> : null}
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader><CardTitle>Courier</CardTitle></CardHeader>
            <CardContent>
              <CourierCard
                orderId={order.id}
                status={order.status}
                deliveryType={order.delivery_type}
                wilayaCode={order.wilaya_code}
                communeName={order.commune_name}
                couriers={configuredCouriers()}
                requestedCourier={order.requested_courier}
                requestedDesk={order.requested_desk}
                assignment={{ options, assignedCourier: order.assigned_courier, assignedDesk: order.assigned_desk, version: order.assignment_version, currency: order.currency }}
                shipment={
                  order.courier
                    ? { courier: order.courier, courierLabel: COURIER_LABELS[order.courier], tracking: order.courier_tracking, status: order.courier_status, statusAt: order.courier_status_at, reference: order.reference, shipmentId: order.courier_shipment_id, labelUrl: order.courier_label_url, reconciliation: order.courier_reconciliation }
                    : null
                }
                error={order.courier_error}
                reconciliationNote={order.courier_reconciliation_note}
              />
            </CardContent>
          </Card>

          {assignmentHistory?.length ? <Card className="rounded-2xl">
            <CardHeader><CardTitle>Courier assignment history</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {assignmentHistory.map((entry) => <div key={entry.id}>
                <p className="font-medium">{entry.previous_courier ? COURIER_LABELS[entry.previous_courier] : "Unassigned"} → {COURIER_LABELS[entry.assigned_courier]}</p>
                <p>Provider estimate: {entry.provider_cost_cents === null ? "Unavailable" : money(entry.provider_cost_cents)}</p>
                <p>{entry.actor_email}</p><p className="text-muted-foreground">{formatDateTime(entry.created_at)}</p>
                {entry.assigned_desk ? <p>{entry.assigned_desk.name}, {entry.assigned_desk.address}</p> : null}
                {entry.customer_agreement ? <p>Customer agreement: {entry.customer_agreement}</p> : null}
              </div>)}
            </CardContent>
          </Card> : null}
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
