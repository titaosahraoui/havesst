import "server-only";
import { configuredCouriers, COURIER_LABELS } from "@/lib/couriers";
import { createAdminClient } from "@/lib/supabase/admin";
import type { CourierId, Order, PickupDesk } from "@/types/database";

export type AssignmentOption = { courier: CourierId; label: string; cost: number | null; desks: PickupDesk[] };

export async function assignmentOptions(order: Pick<Order, "wilaya_code" | "commune_id" | "delivery_type">): Promise<AssignmentOption[]> {
  const db = createAdminClient();
  const couriers = configuredCouriers().map((courier) => courier.id);
  const [{ data: offers, error }, { data: coverage, error: costsError }] = await Promise.all([
    db.rpc("delivery_offers", { p_wilaya_code: order.wilaya_code, p_commune_id: order.commune_id, p_couriers: couriers }),
    db.from("courier_coverage").select("courier, home_provider_cost_cents, desk_provider_cost_cents").eq("wilaya_code", order.wilaya_code).eq("commune_id", order.commune_id),
  ]);
  if (error || costsError) throw new Error("Couldn't load eligible carrier assignments.");
  return offers.filter((offer) => (order.delivery_type === "home" ? offer.home_cents : offer.desk_cents) !== null).map((offer) => {
    const cost = coverage.find((row) => row.courier === offer.courier);
    return { courier: offer.courier, label: COURIER_LABELS[offer.courier], cost: (order.delivery_type === "home" ? cost?.home_provider_cost_cents : cost?.desk_provider_cost_cents) ?? null, desks: offer.desks };
  });
}
