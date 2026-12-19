"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { algerianPhone } from "@/lib/validations/checkout";
import type { DeliveryType, OrderStatus, PickupDesk } from "@/types/database";

export type TrackedOrder = {
  reference: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  deliveryType: DeliveryType;
  wilayaName: string;
  communeName: string;
  totalCents: number;
  currency: string;
  courier: { name: string; tracking: string } | null;
  requestedCourier: string | null;
  desk: PickupDesk | null;
  items: { name: string; variant: string | null; quantity: number }[];
};

export type TrackResult = { ok: true; order: TrackedOrder } | { ok: false; error: string };

// "HV-001002", "hv 1002", "1002" -> "HV-001002"
const referenceSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase().replace(/^HV[\s-]*/, "").replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{1,6}$/, "Enter your order number, e.g. HV-001002"))
  .transform((digits) => `HV-${digits.padStart(6, "0")}`);

const inputSchema = z.object({ reference: referenceSchema, phone: algerianPhone });

const COURIER_NAMES = { yalidine: "Yalidine", zr: "ZR Express", noest: "NOEST Express", test: "Test courier" } as const;

const NOT_FOUND = "We couldn't find an order with this number and phone. Check both and try again.";

const hash = (v: string) => createHash("sha256").update(v).digest("hex").slice(0, 32);

// Public lookup. Needs BOTH the reference and the phone used at checkout, and is
// rate-limited per visitor and per reference, so orders can't be guessed.
export async function trackOrder(input: { reference: string; phone: string }): Promise<TrackResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? NOT_FOUND };
  const { reference, phone } = parsed.data;

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";

  const db = createAdminClient();
  const [byVisitor, byReference] = await Promise.all([
    db.rpc("hit_rate_limit", { p_key: `track:ip:${hash(ip)}`, p_max: 10, p_window: "15 minutes" }),
    db.rpc("hit_rate_limit", { p_key: `track:ref:${reference}`, p_max: 8, p_window: "1 hour" }),
  ]);
  if (byVisitor.error || byReference.error) {
    console.error("rate limit check failed", byVisitor.error ?? byReference.error);
    return { ok: false, error: "Tracking is unavailable right now. Please try again later." };
  }
  if (!byVisitor.data || !byReference.data) {
    return { ok: false, error: "Too many attempts. Please wait a few minutes, or contact us on WhatsApp." };
  }

  const { data: order } = await db
    .from("orders")
    .select("reference, status, created_at, updated_at, delivery_type, wilaya_name, commune_name, total_cents, currency, requested_courier, requested_desk, courier, courier_tracking, order_items(product_name, variant_label, quantity)")
    .eq("reference", reference)
    .eq("customer_phone", phone)
    .maybeSingle();
  if (!order) return { ok: false, error: NOT_FOUND };

  const items = (order as typeof order & { order_items: { product_name: string; variant_label: string | null; quantity: number }[] }).order_items;
  return {
    ok: true,
    order: {
      reference: order.reference,
      status: order.status,
      createdAt: order.created_at,
      updatedAt: order.updated_at,
      deliveryType: order.delivery_type,
      wilayaName: order.wilaya_name,
      communeName: order.commune_name,
      totalCents: order.total_cents,
      currency: order.currency,
      courier: order.courier && order.courier_tracking ? { name: COURIER_NAMES[order.courier], tracking: order.courier_tracking } : null,
      requestedCourier: order.requested_courier ? COURIER_NAMES[order.requested_courier] : null,
      desk: order.requested_desk,
      items: items.map((i) => ({ name: i.product_name, variant: i.variant_label, quantity: i.quantity })),
    },
  };
}
