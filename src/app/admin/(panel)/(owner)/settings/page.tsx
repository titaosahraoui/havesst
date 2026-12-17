import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { DeliveryFeesEditor } from "@/components/admin/settings/delivery-fees-editor";
import { StoreSettingsForm } from "@/components/admin/settings/store-settings-form";
import { WILAYAS } from "@/lib/algeria";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  const supabase = await createClient();
  const [{ data: settings }, { data: rates }] = await Promise.all([
    supabase.from("store_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("shipping_rates").select("wilaya_code, home_cents, desk_cents, is_active"),
  ]);

  const byCode = new Map((rates ?? []).map((r) => [r.wilaya_code, r]));
  const rows = WILAYAS.map((w) => {
    const r = byCode.get(w.code);
    return {
      wilaya_code: w.code,
      name: w.fr,
      home: r?.home_cents == null ? null : r.home_cents / 100,
      desk: r?.desk_cents == null ? null : r.desk_cents / 100,
      is_active: r?.is_active ?? false,
    };
  });

  return (
    <div className="space-y-8">
      <PageHeader title="Settings" description="Store details, where order emails go, and delivery fees per wilaya." />
      <StoreSettingsForm
        initial={{
          store_name: settings?.store_name ?? "HOVEST",
          notification_email: settings?.notification_email ?? "",
          contact_email: settings?.contact_email ?? "",
          contact_phone: settings?.contact_phone ?? "",
          whatsapp_phone: settings?.whatsapp_phone ?? "",
        }}
        currency={settings?.currency ?? "DZD"}
      />
      <DeliveryFeesEditor initial={rows} />
    </div>
  );
}
