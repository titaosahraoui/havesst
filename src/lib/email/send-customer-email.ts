import "server-only";
import { Resend } from "resend";
import CustomerOrderEmail from "@emails/customer-order";
import { publicEnv } from "@/lib/env.public";
import { serverEnv } from "@/lib/env.server";
import { formatMoney } from "@/lib/money";
import { COURIER_LABELS } from "@/lib/couriers";
import { createAdminClient } from "@/lib/supabase/admin";

export type CustomerEmailKind = "received" | "confirmed";

const subjects: Record<CustomerEmailKind, (ref: string) => string> = {
  received: (ref) => `We received your order ${ref}`,
  confirmed: (ref) => `Your order ${ref} is confirmed`,
};

// Emails the customer about their order. Does nothing when they gave no email
// at checkout. Never throws: a failed customer email must not break the order.
export async function sendCustomerEmail(orderId: string, kind: CustomerEmailKind): Promise<{ sent: boolean; reason?: string }> {
  try {
    const env = serverEnv();
    const db = createAdminClient();
    const [{ data: order }, { data: settings }] = await Promise.all([
      db.from("orders").select("*, order_items(*)").eq("id", orderId).single(),
      db.from("store_settings").select("contact_email, contact_phone, notification_email").eq("id", 1).maybeSingle(),
    ]);
    if (!order) return { sent: false, reason: "order not found" };
    if (!order.customer_email) return { sent: false, reason: "no customer email" };

    if (env.EMAIL_DRY_RUN) {
      console.info(`[email dry run] customer "${kind}" email for ${order.reference} skipped`);
      return { sent: false, reason: "dry run" };
    }

    const money = (c: number) => formatMoney(c, order.currency);
    const items = (order as typeof order & { order_items: { product_name: string; variant_label: string | null; quantity: number; line_total_cents: number }[] }).order_items;
    const address = (order.requested_desk
      ? [order.requested_desk.name, order.requested_desk.address, `${order.requested_desk.communeName}, ${order.wilaya_name}`]
      : [order.address_line1, order.address_line2, `${order.commune_name}, ${String(order.wilaya_code).padStart(2, "0")} ${order.wilaya_name}`])
      .filter(Boolean)
      .join("\n");

    const resend = new Resend(env.RESEND_API_KEY);
    const { error } = await resend.emails.send(
      {
        from: env.EMAIL_FROM,
        to: order.customer_email,
        // Customer replies reach the shop, not the no-reply sender.
        replyTo: settings?.contact_email || settings?.notification_email || undefined,
        subject: subjects[kind](order.reference),
        react: CustomerOrderEmail({
          kind,
          reference: order.reference,
          customerName: order.customer_name,
          delivery: [
            order.delivery_type === "home" ? "Home delivery" : "Pickup at the courier's stop-desk",
            order.requested_courier ? COURIER_LABELS[order.requested_courier] : null,
          ].filter(Boolean).join(" · "),
          address,
          items: items.map((i) => ({ name: i.product_name, variant: i.variant_label, quantity: i.quantity, lineTotal: money(i.line_total_cents) })),
          subtotal: money(order.subtotal_cents),
          shipping: money(order.shipping_cents),
          total: money(order.total_cents),
          trackUrl: `${publicEnv.NEXT_PUBLIC_SITE_URL}/track?ref=${order.reference}`,
          contactPhone: settings?.contact_phone ?? null,
        }),
      },
      // One email per order and kind, even if the action runs twice.
      { idempotencyKey: `customer-${kind}/${order.id}` },
    );
    if (error) {
      console.error(`Customer "${kind}" email failed`, order.reference, error.message);
      return { sent: false, reason: error.message };
    }
    return { sent: true };
  } catch (e) {
    console.error(`Customer "${kind}" email failed`, orderId, e);
    return { sent: false, reason: "unexpected error" };
  }
}
