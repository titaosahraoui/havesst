"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { dbError, type ActionResult, OWNER_ONLY } from "@/lib/admin/action-result";
import { CALL_OUTCOMES, ORDER_STATUSES } from "@/lib/admin/labels";
import { isOwner, requireAdmin } from "@/lib/auth";
import { sendCustomerEmail } from "@/lib/email/send-customer-email";
import { sendOrderNotification } from "@/lib/email/send-order-notification";
import { algerianPhone } from "@/lib/validations/checkout";
import type { CallOutcome, OrderStatus } from "@/types/database";

const statusSchema = z.enum(ORDER_STATUSES);

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = z.object({ orderId: z.uuid(), status: statusSchema }).safeParse({ orderId, status });
  if (!parsed.success) return { ok: false, error: "Invalid status." };

  const { error } = await supabase.rpc("set_order_status", { p_order_id: orderId, p_status: status });
  if (error) return { ok: false, error: dbError(error) };
  // Tell the customer, after the response so the admin isn't kept waiting.
  if (status === "confirmed") after(() => sendCustomerEmail(orderId, "confirmed"));
  refresh();
  return { ok: true };
}

export async function saveAdminNote(orderId: string, note: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = z.object({ orderId: z.uuid(), note: z.string().trim().max(2000) }).safeParse({ orderId, note });
  if (!parsed.success) return { ok: false, error: "Note is too long." };

  const { error } = await supabase
    .from("orders")
    .update({ admin_note: parsed.data.note || null })
    .eq("id", orderId);
  if (error) return { ok: false, error: dbError(error) };
  refresh();
  return { ok: true };
}

export async function resendOrderNotification(orderId: string): Promise<ActionResult> {
  await requireAdmin();
  if (!z.uuid().safeParse(orderId).success) return { ok: false, error: "Invalid order." };
  try {
    const { ok } = await sendOrderNotification(orderId, `manual-${Date.now()}`);
    refresh();
    return ok ? { ok: true } : { ok: false, error: "Resend refused the email. Check your API key and sender settings." };
  } catch {
    return { ok: false, error: "Couldn't send the email. Check your Resend settings." };
  }
}

// Log a confirmation call. The order keeps the latest outcome (database trigger).
export async function logOrderCall(orderId: string, outcome: CallOutcome, note: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = z
    .object({ orderId: z.uuid(), outcome: z.enum(CALL_OUTCOMES), note: z.string().trim().max(500) })
    .safeParse({ orderId, outcome, note });
  if (!parsed.success) return { ok: false, error: "Note is too long (500 characters max)." };

  const { error } = await supabase
    .from("order_calls")
    .insert({ order_id: orderId, outcome: parsed.data.outcome, note: parsed.data.note || null });
  if (error) return { ok: false, error: dbError(error) };
  refresh();
  return { ok: true };
}

// Blocked numbers can't place orders: place_order refuses them in the database.
export async function blockPhone(phone: string, reason: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = z.object({ phone: algerianPhone, reason: z.string().trim().max(300) }).safeParse({ phone, reason });
  if (!parsed.success) return { ok: false, error: "Invalid phone number or reason too long." };

  const { error } = await supabase
    .from("blocked_phones")
    .upsert({ phone: parsed.data.phone, reason: parsed.data.reason || null }, { onConflict: "phone", ignoreDuplicates: true });
  if (error) return { ok: false, error: dbError(error) };
  refresh();
  return { ok: true };
}

export async function unblockPhone(phone: string): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  const parsed = algerianPhone.safeParse(phone);
  if (!parsed.success) return { ok: false, error: "Invalid phone number." };

  const { error } = await supabase.from("blocked_phones").delete().eq("phone", parsed.data);
  if (error) return { ok: false, error: dbError(error) };
  refresh();
  return { ok: true };
}
