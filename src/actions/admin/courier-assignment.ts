"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { configuredCouriers } from "@/lib/couriers";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/lib/admin/action-result";

const schema = z.object({
  courier: z.enum(["yalidine", "zr", "noest", "test"]),
  deskId: z.string().trim().min(1).max(100).nullable(),
  agreement: z.string().trim().max(500),
  version: z.number().int().nonnegative(),
});

export async function saveCourierAssignment(orderId: string, values: z.input<typeof schema>): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  const parsed = schema.safeParse(values);
  if (!z.uuid().safeParse(orderId).success || !parsed.success) return { ok: false, error: "Invalid carrier assignment." };
  const v = parsed.data;
  if (!configuredCouriers().some((c) => c.id === v.courier)) return { ok: false, error: "This courier isn't connected." };
  const { error } = await createAdminClient().rpc("assign_order_courier", {
    p_order_id: orderId, p_courier: v.courier, p_desk_id: v.deskId, p_agreement: v.agreement, p_actor: profile.id, p_version: v.version,
  });
  if (error) {
    const errors: Record<string, string> = {
      ASSIGNMENT_LOCKED: "This order can no longer be reassigned.",
      ASSIGNMENT_CHANGED: "Another team member changed the assignment. Reload the order.",
      DELIVERY_UNAVAILABLE: "This carrier isn't eligible for this destination.",
      DESK_UNAVAILABLE: "Choose a valid pickup agency for this carrier.",
      CUSTOMER_AGREEMENT_REQUIRED: "Record the customer's agreement to the new pickup location.",
    };
    return { ok: false, error: errors[error.message] ?? "Couldn't save the carrier assignment." };
  }
  refresh();
  return { ok: true };
}
