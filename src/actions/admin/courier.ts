"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { dbError, type ActionResult } from "@/lib/admin/action-result";
import { assignmentOptions } from "@/lib/admin/courier-assignment";
import { requireAdmin } from "@/lib/auth";
import { CourierError, ShipmentRejected, getCourier, type Desk, type ShipmentInput } from "@/lib/couriers";

const uuid = z.uuid();
const courierId = z.enum(["yalidine", "zr", "noest", "test"]);

// Orders the team has confirmed by phone and not closed.
const SENDABLE = ["confirmed", "processing"] as const;

const errorText = (e: unknown) => (e instanceof CourierError ? e.message : "The courier request failed.");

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

  const operationAt = new Date().toISOString();
  // Claim the order first, including eligibility, so a double click cannot create two parcels.
  const { data: claimed, error: claimError } = await supabase
    .from("orders")
    .update({ courier: courier.id, courier_sent_at: operationAt, courier_operation_at: operationAt, courier_reconciliation: "creating", courier_error: null })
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
    const { data: saved, error } = await supabase
      .from("orders")
      .update({
        courier_tracking: result.tracking,
        courier_shipment_id: result.shipmentId ?? null,
        courier_label_url: result.labelUrl ?? null,
        courier_status: "Sent to courier",
        courier_status_at: new Date().toISOString(),
        courier_error: result.warning ?? null,
        courier_reconciliation: null,
        courier_operation_at: null,
      })
      .eq("id", orderId)
      .eq("courier_operation_at", operationAt).select("id");
    if (error || !saved?.length) {
      // The parcel exists at the courier: say so loudly rather than losing the number.
      refresh();
      return { ok: false, error: `Sent (tracking ${result.tracking}) but saving it failed: ${dbError(error)}. Reconcile the parcel in the courier portal.` };
    }
    // The courier has the parcel details: a confirmed order is now being prepared.
    if (order.status === "confirmed") await supabase.rpc("set_order_status", { p_order_id: orderId, p_status: "processing" });
    refresh();
    return { ok: true, data: { tracking: result.tracking, warning: result.warning ?? null } };
  } catch (e) {
    const rejected = e instanceof ShipmentRejected;
    const message = rejected ? errorText(e) : `${errorText(e)} Shipment outcome is uncertain. Reconcile before resending.`;
    await supabase.from("orders").update(rejected
      ? { courier: null, courier_sent_at: null, courier_error: message.slice(0, 500), courier_reconciliation: null, courier_operation_at: null }
      : { courier_reconciliation: "create_uncertain", courier_error: message.slice(0, 500) })
      .eq("id", orderId).eq("courier_operation_at", operationAt);
    refresh();
    return { ok: false, error: message };
  }
}

export async function refreshCourierStatus(orderId: string): Promise<ActionResult<{ status: string | null }>> {
  const { supabase } = await requireAdmin();
  if (!uuid.safeParse(orderId).success) return { ok: false, error: "Invalid order." };
  const { data: order } = await supabase.from("orders").select("courier, courier_tracking, courier_shipment_id, courier_label_url, courier_reconciliation, courier_operation_at, courier_sent_at").eq("id", orderId).maybeSingle();
  const courier = order?.courier ? getCourier(order.courier) : null;
  if (!order?.courier_tracking || !courier) return { ok: false, error: "This order hasn't been sent to a courier." };
  if (!courier.configured()) return { ok: false, error: `${courier.label} isn't connected any more.` };
  if (order.courier_reconciliation) return { ok: false, error: "Reconcile the shipment before refreshing its status." };
  try {
    const status = await courier.getStatus({ tracking: order.courier_tracking, shipmentId: order.courier_shipment_id, labelUrl: order.courier_label_url });
    if (status) {
      const text = status.location ? `${status.status} · ${status.location}` : status.status;
      await supabase
        .from("orders")
        .update({ courier_status: text.slice(0, 200), courier_status_at: status.at ?? new Date().toISOString(), courier_error: null })
        .eq("id", orderId).eq("courier_tracking", order.courier_tracking).eq("courier", courier.id).is("courier_reconciliation", null);
    }
    refresh();
    return { ok: true, data: { status: status?.status ?? null } };
  } catch (e) {
    return { ok: false, error: errorText(e) };
  }
}

// Cancels the parcel only after the provider confirms cancellation.
export async function cancelShipment(orderId: string): Promise<ActionResult<{ warning: string | null }>> {
  const { supabase } = await requireAdmin();
  if (!uuid.safeParse(orderId).success) return { ok: false, error: "Invalid order." };
  const { data: order } = await supabase.from("orders").select("courier, courier_tracking, courier_shipment_id, courier_label_url, courier_reconciliation").eq("id", orderId).maybeSingle();
  const courier = order?.courier ? getCourier(order.courier) : null;
  if (!order?.courier_tracking || !courier || order.courier_reconciliation) return { ok: false, error: "There is no shipment eligible for cancellation. Reconcile any uncertain outcome first." };
  const operationAt = new Date().toISOString();
  const { data: claimed, error: claimError } = await supabase.from("orders")
    .update({ courier_reconciliation: "cancelling", courier_operation_at: operationAt })
    .eq("id", orderId).eq("courier", courier.id).eq("courier_tracking", order.courier_tracking)
    .is("courier_reconciliation", null).select("id");
  if (claimError) return { ok: false, error: dbError(claimError) };
  if (!claimed?.length) return { ok: false, error: "This shipment is already being updated." };

  let warning: string;
  try {
    const done = courier.configured() ? await courier.cancel({ tracking: order.courier_tracking, shipmentId: order.courier_shipment_id, labelUrl: order.courier_label_url }) : null;
    if (done === true) {
      const { data: saved, error } = await supabase.from("orders").update(clearedShipment)
        .eq("id", orderId).eq("courier_operation_at", operationAt).select("id");
      if (!error && saved?.length) {
        refresh();
        return { ok: true, data: { warning: null } };
      }
      warning = `Provider confirmed cancellation, but saving failed: ${dbError(error)}. Verify in the portal.`;
    } else {
      warning = done === false ? `${courier.label} refused cancellation. Verify the parcel in the provider portal.` : `Cancel ${order.courier_tracking} in the ${courier.label} portal, then verify the cancellation.`;
    }
  } catch (e) {
    warning = `${errorText(e)} Verify cancellation in the provider portal.`;
  }
  await supabase.from("orders").update({ courier_reconciliation: "cancel_uncertain", courier_error: warning.slice(0, 500) })
    .eq("id", orderId).eq("courier_operation_at", operationAt);
  refresh();
  return { ok: false, error: warning };
}

const clearedShipment = {
  courier: null, courier_tracking: null, courier_shipment_id: null, courier_label_url: null,
  courier_status: null, courier_status_at: null, courier_error: null, courier_sent_at: null,
  courier_reconciliation: null, courier_operation_at: null,
};

const reconcileSchema = z.object({
  outcome: z.enum(["found", "absent", "cancelled", "active"]),
  tracking: z.string().trim().max(80),
  shipmentId: z.string().trim().max(80),
  evidence: z.string().trim().min(10, "Record the provider verification details.").max(350),
});
export type ReconcileValues = z.input<typeof reconcileSchema>;

// Staff verify the exact parcel in the provider portal, recording the evidence.
export async function reconcileShipment(orderId: string, values: ReconcileValues): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  const parsed = reconcileSchema.safeParse(values);
  if (!uuid.safeParse(orderId).success || !parsed.success) return { ok: false, error: "Enter valid provider verification details." };
  const { data: order } = await supabase.from("orders")
    .select("courier, courier_reconciliation, courier_operation_at, courier_tracking, status")
    .eq("id", orderId).maybeSingle();
  if (!order?.courier || !order.courier_reconciliation) return { ok: false, error: "No shipment requires reconciliation." };
  // An interrupted request may have been terminated. Never let a human release a live claim.
  if ((order.courier_reconciliation === "creating" || order.courier_reconciliation === "cancelling") &&
      (!order.courier_operation_at || Date.now() - Date.parse(order.courier_operation_at) < 10 * 60_000)) {
    return { ok: false, error: "A provider request may still be running. Wait ten minutes before reconciling." };
  }
  const { outcome, tracking, shipmentId, evidence } = parsed.data;
  const creating = order.courier_reconciliation.startsWith("creat");
  if (creating ? !["found", "absent"].includes(outcome) : !["cancelled", "active"].includes(outcome)) {
    return { ok: false, error: "Choose a verification outcome matching the current shipment state." };
  }
  if (outcome === "found" && !tracking) return { ok: false, error: "Enter the tracking number of the verified parcel." };
  const updates = outcome === "absent" || outcome === "cancelled" ? clearedShipment
    : outcome === "found" ? { courier_tracking: tracking, courier_shipment_id: shipmentId || null, courier_status: "Sent to courier", courier_status_at: new Date().toISOString(), courier_error: null, courier_reconciliation: null, courier_operation_at: null }
    : { courier_error: null, courier_reconciliation: null, courier_operation_at: null };
  let query = supabase.from("orders").update({ ...updates, courier_reconciliation_note: `${outcome}: ${evidence} (${profile.email}, ${new Date().toISOString()})`.slice(0, 500) })
    .eq("id", orderId).eq("courier", order.courier).eq("courier_reconciliation", order.courier_reconciliation);
  query = order.courier_operation_at ? query.eq("courier_operation_at", order.courier_operation_at) : query.is("courier_operation_at", null);
  const { data, error } = await query.select("id");
  if (error) return { ok: false, error: dbError(error) };
  if (!data?.length) return { ok: false, error: "Shipment changed. Reload before reconciling." };
  if (outcome === "found" && order.status === "confirmed") await supabase.rpc("set_order_status", { p_order_id: orderId, p_status: "processing" });
  refresh();
  return { ok: true };
}
