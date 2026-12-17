"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { dbError, type ActionResult } from "@/lib/admin/action-result";
import { requireAdmin } from "@/lib/auth";
import { STORE_CONTACT_TAG } from "@/lib/store/contact";
import { algerianPhone } from "@/lib/validations/checkout";

const settingsSchema = z.object({
  store_name: z.string().trim().min(2).max(60),
  notification_email: z.email("Enter a valid email").or(z.literal("")),
  contact_email: z.email("Enter a valid email").or(z.literal("")),
  contact_phone: algerianPhone.or(z.literal("")),
  whatsapp_phone: algerianPhone.or(z.literal("")),
});
export type SettingsValues = z.input<typeof settingsSchema>;

export async function saveSettings(values: SettingsValues): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (profile.role !== "admin") return { ok: false, error: "Only admins can change store settings." };
  const parsed = settingsSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid settings." };
  const v = parsed.data;
  const { error } = await supabase
    .from("store_settings")
    .update({
      store_name: v.store_name,
      notification_email: v.notification_email || null,
      contact_email: v.contact_email || null,
      contact_phone: v.contact_phone || null,
      whatsapp_phone: v.whatsapp_phone || null,
    })
    .eq("id", 1);
  if (error) return { ok: false, error: dbError(error) };
  updateTag(STORE_CONTACT_TAG); // storefront WhatsApp links
  refresh();
  return { ok: true };
}

const rateSchema = z.object({
  wilaya_code: z.number().int().min(1).max(69),
  home: z.number().min(0).max(100000).nullable(), // DA, null = not offered
  desk: z.number().min(0).max(100000).nullable(),
  is_active: z.boolean(),
});
export type RateValues = z.infer<typeof rateSchema>;

export async function saveShippingRates(rates: RateValues[]): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  if (profile.role !== "admin") return { ok: false, error: "Only admins can change delivery fees." };
  const parsed = z.array(rateSchema).min(1).max(69).safeParse(rates);
  if (!parsed.success) return { ok: false, error: "Fees must be 0 or more." };

  const { error } = await supabase.from("shipping_rates").upsert(
    parsed.data.map((r) => ({
      wilaya_code: r.wilaya_code,
      home_cents: r.home == null ? null : Math.round(r.home * 100),
      desk_cents: r.desk == null ? null : Math.round(r.desk * 100),
      is_active: r.is_active,
    })),
    { onConflict: "wilaya_code" },
  );
  if (error) return { ok: false, error: dbError(error) };
  refresh();
  return { ok: true };
}
