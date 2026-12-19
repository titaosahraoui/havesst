"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { dbError, type ActionResult } from "@/lib/admin/action-result";
import { assignmentOptions } from "@/lib/admin/courier-assignment";
import { requireAdmin } from "@/lib/auth";
import { CourierError, getCourier, type Desk, type ShipmentInput } from "@/lib/couriers";

const uuid = z.uuid();
const courierId = z.enum(["yalidine", "zr", "noest", "test"]);

// Orders the team has confirmed by phone and not closed.
const SENDABLE = ["confirmed", "processing"] as const;

const errorText = (e: unknown) => (e instanceof CourierError ? e.message : "The courier request failed. Try again in a minute.");

function courierOrError(id: string) {
  const parsed = courierId.safeParse(id);
  const courier = parsed.success ? getCourier(parsed.data) : null;
  if (!courier || !courier.configured()) return null;
  return courier;
}

export async function listCourierDesks(courier: string, wilayaCode: number): Promise<ActionResult<{ desks: Desk[] }>> {
  await requireAdmin();
  const c = courierOrError(courier);
  if (!c) return { ok: false, error: "This courier isn't connected." };
  if (!Number.isInteger(wilayaCode) || wilayaCode < 1 || wilayaCode > 69) return { ok: false, error: "Invalid wilaya." };
  try {
    return { ok: true, data: { desks: await c.listDesks(wilayaCode) } };
  } catch (e) {
    return { ok: false, error: errorText(e) };
  }
}

const sendSchema = z.object({
  courier: courierId,
  communeName: z.string().trim().min(2, "Enter the commune").max(80),
  weightKg: z.number().min(0.1).max(30),
  deskId: z.string().trim().max(80).nullable(),
});
export type SendToCourierValues = z.input<typeof sendSchema>;

export async function sendToCourier(orderId: string, values: SendToCourierValues): Promise<ActionResult<{ tracking: string; warning: string | null }>> {
  const { supabase } = await requireAdmin();
  if (!uuid.safeParse(orderId).success) return { ok: false, error: "Invalid order." };
  const parsed = sendSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;
  const courier = courierOrError(v.courier);
  if (!courier) return { ok: false, error: "This courier isn't connected." };

  const { data: order } = await supabase
    .from("orders")
    .select("id, reference, status, customer_name, customer_phone, wilaya_code, wilaya_name, commune_id, commune_name, requested_courier, requested_desk, assigned_courier, assigned_desk, assignment_version, delivery_type, address_line1, address_line2, notes, total_cents, courier, order_items(product_name, variant_label, unit_price_cents, quantity)")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { ok: false, error: "This order no longer exists." };
  if (order.courier) return { ok: false, error: "This order was already sent to a courier." };
  if (!SENDABLE.includes(order.status as (typeof SENDABLE)[number])) return { ok: false, error: "Confirm the order by phone before sending it to a courier." };
  if (order.delivery_type === "desk" && courier.needsDesk() && !v.deskId) return { ok: false, error: "Choose the courier's stop-desk for this order." };

  const selectedCourier = order.assigned_courier ?? order.requested_courier;
  const selectedDesk = order.assigned_desk ?? order.requested_desk;
  if (selectedCourier) {
    if (v.courier !== selectedCourier || v.communeName !== (selectedDesk?.communeName ?? order.commune_name) || v.deskId !== (selectedDesk?.id ?? null)) {
      return { ok: false, error: "Save the carrier assignment before sending this order." };
    }
    try {
      const options = await assignmentOptions(order);
      const option = options.find((candidate) => candidate.courier === selectedCourier);
      if (!option || (order.delivery_type === "desk" && (!selectedDesk || !option.desks.some((desk) => desk.id === selectedDesk.id && desk.name === selectedDesk.name && desk.address === selectedDesk.address && desk.communeId === selectedDesk.communeId)))) {
        return { ok: false, error: "The saved delivery assignment is no longer eligible. Review it before sending." };
      }
    } catch {
      return { ok: false, error: "Couldn't verify delivery eligibility. Try again." };
    }
  }

  // Claim the order first, so a double click can't create two parcels.
  const { data: claimed, error: claimError } = await supabase
    .from("orders")
    .update({ courier: courier.id, courier_sent_at: new Date().toISOString(), courier_error: null })
    .eq("id", orderId)
    .is("courier", null)
    .eq("assignment_version", order.assignment_version)
    .in("status", [...SENDABLE])
    .select("id");
  if (claimError) return { ok: false, error: dbError(claimError) };
  if (!claimed?.length) return { ok: false, error: "This order is already being sent." };

  const items = (order as unknown as { order_items: { product_name: string; variant_label: string | null; unit_price_cents: number; quantity: number }[] }).order_items;
  const [firstName, ...rest] = order.customer_name.trim().split(/\s+/);
  const input: ShipmentInput = {
    reference: order.reference,
    fullName: order.customer_name.trim(),
    firstName: firstName ?? "",
    lastName: rest.join(" "),
    phone: order.customer_phone,
    address: [order.address_line1, order.address_line2].filter(Boolean).join(", "),
    wilayaCode: order.wilaya_code,
    wilayaName: order.wilaya_name,
    communeName: v.communeName,
    products: items.map((i) => ({ name: i.variant_label ? `${i.product_name} (${i.variant_label})` : i.product_name, quantity: i.quantity, unitPrice: Math.round(i.unit_price_cents / 100) })),
    productText: items.map((i) => `${i.quantity} x ${i.product_name}${i.variant_label ? ` (${i.variant_label})` : ""}`).join(", "),
    codAmount: Math.round(order.total_cents / 100),
    weightKg: v.weightKg,
    deliveryType: order.delivery_type,
    deskId: order.delivery_type === "desk" ? v.deskId : null,
    note: order.notes,
  };

  try {
    const result = await courier.createShipment(input);
    const { error } = await supabase
      .from("orders")
      .update({
        courier_tracking: result.tracking,
        courier_shipment_id: result.shipmentId ?? null,
        courier_label_url: result.labelUrl ?? null,
        courier_status: "Sent to courier",
        courier_status_at: new Date().toISOString(),
        courier_error: result.warning ?? null,
      })
      .eq("id", orderId);
    if (error) {
      // The parcel exists at the courier: say so loudly rather than losing the number.
      return { ok: false, error: `Sent (tracking ${result.tracking}) but saving it failed: ${dbError(error)}. Note the number.` };
    }
    // The courier has the parcel details: a confirmed order is now being prepared.
    if (order.status === "confirmed") await supabase.rpc("set_order_status", { p_order_id: orderId, p_status: "processing" });
    refresh();
    return { ok: true, data: { tracking: result.tracking, warning: result.warning ?? null } };
  } catch (e) {
    const message = errorText(e);
    await supabase.from("orders").update({ courier: null, courier_sent_at: null, courier_error: message.slice(0, 500) }).eq("id", orderId);
    refresh();
    return { ok: false, error: message };
  }
}

export async function refreshCourierStatus(orderId: string): Promise<ActionResult<{ status: string | null }>> {
  const { supabase } = await requireAdmin();
  if (!uuid.safeParse(orderId).success) return { ok: false, error: "Invalid order." };
  const { data: order } = await supabase.from("orders").select("courier, courier_tracking, courier_shipment_id, courier_label_url").eq("id", orderId).maybeSingle();
  const courier = order?.courier ? getCourier(order.courier) : null;
  if (!order?.courier_tracking || !courier) return { ok: false, error: "This order hasn't been sent to a courier." };
  if (!courier.configured()) return { ok: false, error: `${courier.label} isn't connected any more.` };
  try {
    const status = await courier.getStatus({ tracking: order.courier_tracking, shipmentId: order.courier_shipment_id, labelUrl: order.courier_label_url });
    if (status) {
      const text = status.location ? `${status.status} · ${status.location}` : status.status;
      await supabase
        .from("orders")
        .update({ courier_status: text.slice(0, 200), courier_status_at: status.at ?? new Date().toISOString(), courier_error: null })
        .eq("id", orderId);
    }
    refresh();
    return { ok: true, data: { status: status?.status ?? null } };
  } catch (e) {
    return { ok: false, error: errorText(e) };
  }
}

// Cancels the parcel at the courier (when its API allows it) and unlinks it from the order.
export async function cancelShipment(orderId: string): Promise<ActionResult<{ warning: string | null }>> {
  const { supabase } = await requireAdmin();
  if (!uuid.safeParse(orderId).success) return { ok: false, error: "Invalid order." };
  const { data: order } = await supabase.from("orders").select("courier, courier_tracking, courier_shipment_id, courier_label_url").eq("id", orderId).maybeSingle();
  const courier = order?.courier ? getCourier(order.courier) : null;
  if (!order?.courier || !courier) return { ok: false, error: "This order hasn't been sent to a courier." };

  let warning: string | null = null;
  if (order.courier_tracking && courier.configured()) {
    try {
      const done = await courier.cancel({ tracking: order.courier_tracking, shipmentId: order.courier_shipment_id, labelUrl: order.courier_label_url });
      if (done === false) return { ok: false, error: `${courier.label} refused to cancel it (it may already be on its way). Contact them.` };
      if (done === null) warning = `${courier.label} can't cancel through its API: also cancel ${order.courier_tracking} in their dashboard.`;
    } catch (e) {
      return { ok: false, error: errorText(e) };
    }
  }
  const { error } = await supabase
    .from("orders")
    .update({ courier: null, courier_tracking: null, courier_shipment_id: null, courier_label_url: null, courier_status: null, courier_status_at: null, courier_error: warning, courier_sent_at: null })
    .eq("id", orderId);
  if (error) return { ok: false, error: dbError(error) };
  refresh();
  return { ok: true, data: { warning } };
}
