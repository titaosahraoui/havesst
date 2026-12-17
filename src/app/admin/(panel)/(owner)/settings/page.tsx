import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { DeliveryFeesEditor } from "@/components/admin/settings/delivery-fees-editor";
import { StoreSettingsForm } from "@/components/admin/settings/store-settings-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WILAYAS } from "@/lib/algeria";
import { courierConnections } from "@/lib/couriers";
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
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>Couriers</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ul className="grid gap-2 sm:grid-cols-3">
            {courierConnections().map((c) => (
              <li key={c.id} className="flex items-center justify-between rounded-xl border px-4 py-3">
                <span className="font-medium">{c.label}</span>
                <span className={c.connected ? "text-emerald-700" : "text-muted-foreground"}>{c.connected ? "Connected" : "Not connected"}</span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">
            Courier API keys are secrets, so they live in the server environment (Vercel → Settings → Environment Variables, or
            .env.local), not here. docs/COURIERS.md lists the variable names for each courier.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
