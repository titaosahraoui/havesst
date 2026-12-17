"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { OWNER_ONLY, type ActionResult } from "@/lib/admin/action-result";
import { isOwner, requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

// Team management uses the secret-key client (auth admin API), so every action
// first checks that the signed-in user is the store admin.

const roleSchema = z.enum(["admin", "staff"]);
const uuid = z.uuid();

const memberSchema = z.object({
  email: z.email("Enter a valid email").trim().toLowerCase(),
  full_name: z.string().trim().min(2, "Enter a name").max(80),
  role: roleSchema,
  password: z.string().min(10, "Use at least 10 characters").max(72),
});
export type MemberValues = z.input<typeof memberSchema>;

export async function addTeamMember(values: MemberValues): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  const parsed = memberSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;

  const db = createAdminClient();
  const { data: created, error } = await db.auth.admin.createUser({
    email: v.email,
    password: v.password,
    email_confirm: true,
    user_metadata: { full_name: v.full_name },
  });
  if (error || !created.user) {
    const taken = /already|registered|exists/i.test(error?.message ?? "");
    return { ok: false, error: taken ? "This email already has an account." : "Couldn't create the account. Try again." };
  }

  const { error: profileError } = await db
    .from("profiles")
    .upsert({ id: created.user.id, email: v.email, full_name: v.full_name, role: v.role });
  if (profileError) {
    await db.auth.admin.deleteUser(created.user.id); // don't leave a half-made account
    return { ok: false, error: "Couldn't save the team member. Try again." };
  }
  refresh();
  return { ok: true };
}

export async function setTeamRole(userId: string, role: "admin" | "staff"): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  const parsed = z.object({ userId: uuid, role: roleSchema }).safeParse({ userId, role });
  if (!parsed.success) return { ok: false, error: "Invalid request." };
  if (userId === profile.id) return { ok: false, error: "You can't change your own role." };

  const { error } = await createAdminClient().from("profiles").update({ role: parsed.data.role }).eq("id", userId);
  if (error) return { ok: false, error: "Couldn't change the role. Try again." };
  refresh();
  return { ok: true };
}

// Deletes the login. Call notes and blocked numbers they created stay (author becomes empty).
export async function removeTeamMember(userId: string): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  if (!uuid.safeParse(userId).success) return { ok: false, error: "Invalid request." };
  if (userId === profile.id) return { ok: false, error: "You can't remove yourself." };

  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) return { ok: false, error: "Couldn't remove this person. Try again." };
  refresh();
  return { ok: true };
}
