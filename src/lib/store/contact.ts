import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";

export const STORE_CONTACT_TAG = "store-contact";

export type StoreContact = {
  storeName: string;
  whatsappPhone: string | null;
  whatsappUrl: string | null;
  contactPhone: string | null;
};

// "0550123456" -> "https://wa.me/213550123456"
export function whatsappLink(localPhone: string, text?: string) {
  const url = `https://wa.me/213${localPhone.replace(/^0/, "")}`;
  return text ? `${url}?text=${encodeURIComponent(text)}` : url;
}

// Public contact details for the storefront. Cached; saving Settings refreshes it.
export async function getStoreContact(): Promise<StoreContact> {
  "use cache";
  cacheTag(STORE_CONTACT_TAG);
  cacheLife("days");

  const { data } = await createAdminClient()
    .from("store_settings")
    .select("store_name, whatsapp_phone, contact_phone")
    .eq("id", 1)
    .maybeSingle();

  return {
    storeName: data?.store_name ?? "HOVEST",
    whatsappPhone: data?.whatsapp_phone ?? null,
    whatsappUrl: data?.whatsapp_phone ? whatsappLink(data.whatsapp_phone) : null,
    contactPhone: data?.contact_phone ?? null,
  };
}
