import { createClient } from "@supabase/supabase-js";
import { assertLocalSupabase, env, phones, users } from "./env";

// Fresh test accounts and data on the local database before every run.
export default async function globalSetup() {
  assertLocalSupabase(env.supabaseUrl);
  const db = createClient(env.supabaseUrl, env.secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

  for (const [role, email] of [["admin", users.admin], ["staff", users.staff]] as const) {
    const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
    const existing = list?.users.find((u) => u.email === email);
    if (existing) await db.auth.admin.deleteUser(existing.id);
    const { data, error } = await db.auth.admin.createUser({ email, password: env.password, email_confirm: true });
    if (error || !data.user) throw new Error(`Couldn't create ${role} test user: ${error?.message}`);
    const { error: pErr } = await db.from("profiles").upsert({ id: data.user.id, email, full_name: `E2E ${role}`, role });
    if (pErr) throw new Error(`Couldn't create ${role} profile: ${pErr.message}`);
  }

  await db.from("blocked_phones").upsert({ phone: phones.blocked, reason: "e2e test" });
}
