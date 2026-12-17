"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { dbError, type ActionResult } from "@/lib/admin/action-result";
import { requireAdmin } from "@/lib/auth";
import { sendOrderNotification } from "@/lib/email/send-order-notification";
import type { OrderStatus } from "@/types/database";

const statusSchema = z.enum(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"]);

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = z.object({ orderId: z.uuid(), status: statusSchema }).safeParse({ orderId, status });
  if (!parsed.success) return { ok: false, error: "Invalid status." };

  const { error } = await supabase.rpc("set_order_status", { p_order_id: orderId, p_status: status });
  if (error) return { ok: false, error: dbError(error) };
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
