import "server-only";
import { Resend } from "resend";
import NewOrderEmail from "@emails/new-order";
import { publicEnv } from "@/lib/env.public";
import { serverEnv } from "@/lib/env.server";
import { formatMoney } from "@/lib/money";
import { createAdminClient } from "@/lib/supabase/admin";

// Sends the "new order" email for an order that is ALREADY saved, then records
// the result on the order. Safe to call again from the admin to retry.
// `attempt` changes the idempotency key: pass a new value for a manual resend.
export async function sendOrderNotification(orderId: string, attempt = "initial") {
  const env = serverEnv();
  const db = createAdminClient();

  const { data: order, error } = await db
    .from("orders")
    .select("*, order_items(*)")
    .eq("id", orderId)
    .single();
  if (error || !order) throw new Error(`Order ${orderId} not found`);

  // The admin Settings page can override the recipient; the env var is the fallback.
  const { data: settings } = await db.from("store_settings").select("notification_email").eq("id", 1).maybeSingle();
  const recipient = settings?.notification_email || env.ORDER_NOTIFICATION_EMAIL;

  const money = (c: number) => formatMoney(c, order.currency);
  const delivery =
    order.delivery_type === "home" ? "Home delivery" : "Stop-desk pickup (courier office)";
  const address = (order.requested_desk ? [
    order.requested_desk.name,
    order.requested_desk.address,
    `${order.requested_desk.communeName}, ${order.wilaya_name}`,
  ] : [
    order.address_line1,
    order.address_line2,
    `${order.commune_name}, ${String(order.wilaya_code).padStart(2, "0")} ${order.wilaya_name}`,
  ])
    .filter(Boolean)
    .join("\n");

  const items = (order as typeof order & { order_items: { product_name: string; variant_label: string | null; quantity: number; line_total_cents: number }[] }).order_items;

  if (env.EMAIL_DRY_RUN) {
    console.info(`[email dry run] new order ${order.reference} -> notification skipped`);
    return { ok: true };
  }

  const resend = new Resend(env.RESEND_API_KEY);
  const { error: sendError } = await resend.emails.send(
    {
      from: env.EMAIL_FROM,
      to: recipient,
      replyTo: order.customer_email ?? undefined,
      subject: `New order ${order.reference}: ${money(order.total_cents)}`,
      react: NewOrderEmail({
        reference: order.reference,
        customerName: order.customer_name,
        customerEmail: order.customer_email,
        delivery,
        customerPhone: order.customer_phone,
        address,
        notes: order.notes,
        items: items.map((i) => ({
          name: i.product_name,
          variant: i.variant_label,
          quantity: i.quantity,
          lineTotal: money(i.line_total_cents),
        })),
        subtotal: money(order.subtotal_cents),
        shipping: money(order.shipping_cents),
        total: money(order.total_cents),
        manageUrl: `${publicEnv.NEXT_PUBLIC_SITE_URL}/admin/orders/${order.id}`,
      }),
    },
    // Same order + attempt => same key, so an automatic retry never sends a duplicate.
    { idempotencyKey: `order-notification/${order.id}/${attempt}` },
  );

  await db
    .from("orders")
    .update(
      sendError
        ? { notification_status: "failed", notification_error: sendError.message }
        : { notification_status: "sent", notification_error: null, notified_at: new Date().toISOString() },
    )
    .eq("id", order.id);

  return { ok: !sendError };
}
