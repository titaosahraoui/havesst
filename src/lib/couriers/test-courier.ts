import { env } from "./http";
import { CourierError, type Courier } from "./types";
import { createAdminClient } from "@/lib/supabase/admin";

// Fake courier for automated tests and demos. Enabled only with COURIER_TEST_MODE=true.
// Never calls the network. A commune named "Nowhere" is refused, to test error handling.
export const testCourier: Courier = {
  id: "test",
  label: "Test courier",
  configured: () => {
    const databaseUrl = env("NEXT_PUBLIC_SUPABASE_URL");
    const siteUrl = env("NEXT_PUBLIC_SITE_URL") || "http://localhost:3000";
    return env("COURIER_TEST_MODE") === "true" && env("VERCEL_ENV") !== "production"
      && URL.canParse(databaseUrl) && ["localhost", "127.0.0.1", "kong", "host.docker.internal"].includes(new URL(databaseUrl).hostname)
      && URL.canParse(siteUrl) && ["localhost", "127.0.0.1"].includes(new URL(siteUrl).hostname);
  },
  needsDesk: () => true,
  async createShipment(s) {
    if (s.communeName.trim().toLowerCase() === "nowhere") throw new CourierError(`Test courier: commune "${s.communeName}" is not served.`);
    if (s.deliveryType === "desk" && !s.deskId) throw new CourierError("Choose a desk first.");
    return { tracking: `TEST-${s.reference}`, labelUrl: null };
  },
  async getStatus() {
    return { status: "In transit (test)", at: new Date().toISOString(), location: "Test hub" };
  },
  async listDesks(wilayaCode) {
    const { data, error } = await createAdminClient().from("courier_desks")
      .select("desk_id, name, address, commune_name")
      .eq("courier", "test").eq("wilaya_code", wilayaCode).eq("is_active", true).order("desk_id");
    if (error) throw new CourierError("Couldn't load test pickup agencies.");
    return data.map((desk) => ({ id: desk.desk_id, name: desk.name, address: desk.address, commune: desk.commune_name }));
  },
  async getLabel() {
    return null;
  },
  async cancel() {
    return true;
  },
};
