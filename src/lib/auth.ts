import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/types/database";

// Any team member (role "admin" or "staff").
// Call at the top of every admin page, Server Action and Route Handler.
// Server Actions are public endpoints: proxy.ts alone is not enough.
// Cached per request, so calling it in several places costs one lookup.
export const requireAdmin = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/admin/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", userId)
    .maybeSingle();

  if (!profile) redirect("/admin/login?error=not-authorized");
  return { supabase, profile };
});

export const isOwner = (role: AppRole) => role === "admin";

// Pages only the store admin (role "admin") may open. Staff are sent to the dashboard.
// The database enforces the same rule (private.is_owner()).
export async function requireOwner() {
  const ctx = await requireAdmin();
  if (!isOwner(ctx.profile.role)) redirect("/admin/dashboard");
  return ctx;
}
