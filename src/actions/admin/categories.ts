"use server";

import { refresh, updateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/store/catalog";
import { z } from "zod";
import { OWNER_ONLY, dbError, type ActionResult } from "@/lib/admin/action-result";
import { isOwner, requireAdmin } from "@/lib/auth";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(60),
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes"),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  sort_order: z.number().int().min(0).max(999),
});
export type CategoryValues = z.infer<typeof categorySchema>;

export async function saveCategory(id: string | null, values: CategoryValues): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  const parsed = categorySchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid category." };
  const row = { ...parsed.data, description: parsed.data.description || null };
  const { error } = id
    ? await supabase.from("categories").update(row).eq("id", id)
    : await supabase.from("categories").insert(row);
  if (error) return { ok: false, error: dbError(error) };
  updateTag(CATALOG_TAG); // sitemap + page titles
  refresh();
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (!isOwner(profile.role)) return OWNER_ONLY;
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Invalid category." };
  // Products in this category stay, with no category.
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return { ok: false, error: dbError(error) };
  updateTag(CATALOG_TAG); // sitemap + page titles
  refresh();
  return { ok: true };
}
