import { clip, courierMessage, env, requestJson } from "./http";
import { CourierError, ShipmentRejected, type Courier, type Desk } from "./types";

// Yalidine API v1 (https://api.yalidine.app/v1). Headers X-API-ID / X-API-TOKEN.
// Env: YALIDINE_API_ID, YALIDINE_API_TOKEN, YALIDINE_FROM_WILAYA (your shop's wilaya name, e.g. "Alger").
const BASE = "https://api.yalidine.app/v1";
const NAME = "Yalidine";

const headers = () => ({ "X-API-ID": env("YALIDINE_API_ID"), "X-API-TOKEN": env("YALIDINE_API_TOKEN") });

type CreateRow = { success?: boolean; tracking?: string | null; label?: string | null; message?: string };
type Paged<T> = { has_more?: boolean; data?: T[] };

export const yalidine: Courier = {
  id: "yalidine",
  label: "Yalidine",
  needsDesk: () => true,
  configured: () => Boolean(env("YALIDINE_API_ID") && env("YALIDINE_API_TOKEN") && env("YALIDINE_FROM_WILAYA")),

  async createShipment(s) {
    const parcel = {
      order_id: s.reference,
      from_wilaya_name: env("YALIDINE_FROM_WILAYA"),
      firstname: s.firstName || s.lastName,
      familyname: s.lastName || s.firstName,
      contact_phone: s.phone,
      address: s.address || s.communeName,
      to_commune_name: s.communeName,
      to_wilaya_name: s.wilayaName,
      product_list: clip(s.productText, 150),
      // The customer pays exactly our order total (delivery included), so the
      // Yalidine fee is not added on top: freeshipping = true.
      price: s.codAmount,
      freeshipping: true,
      do_insurance: false,
      declared_value: s.codAmount,
      length: 30,
      width: 20,
      height: 10,
      weight: Math.max(1, Math.ceil(s.weightKg)),
      is_stopdesk: s.deliveryType === "desk",
      ...(s.deliveryType === "desk" ? { stopdesk_id: Number(s.deskId) } : {}),
      has_exchange: false,
    };
    if (s.deliveryType === "desk" && !Number.isFinite(parcel.stopdesk_id)) throw new ShipmentRejected("Choose a Yalidine stop-desk first.");

    const body = await requestJson<Record<string, CreateRow>>(NAME, `${BASE}/parcels/`, { headers: headers(), body: [parcel] });
    const row = body?.[s.reference] ?? Object.values(body ?? {})[0];
    if (row?.success === false && !row.tracking) throw new ShipmentRejected(`${NAME}: ${courierMessage(row, "the parcel was refused.")}`);
    if (!row?.tracking) throw new CourierError(`${NAME}: create response did not establish a parcel reference.`);
    return { tracking: row.tracking, labelUrl: row.label ?? null };
  },

  async getStatus({ tracking }) {
    const body = await requestJson<Paged<{ status?: string; date_status?: string; center_name?: string; commune_name?: string; reason?: string }>>(
      NAME,
      `${BASE}/histories/`,
      { headers: headers(), query: { tracking, page_size: 100 } },
    );
    // Newest event wins ("YYYY-MM-DD HH:MM:SS" sorts as text).
    const last = (body?.data ?? []).slice().sort((x, y) => (y.date_status ?? "").localeCompare(x.date_status ?? ""))[0];
    if (!last?.status) return null;
    return {
      status: last.reason ? `${last.status} (${last.reason})` : last.status,
      at: last.date_status ? new Date(last.date_status.replace(" ", "T") + "+01:00").toISOString() : null,
      location: last.center_name || last.commune_name || null,
    };
  },

  async listDesks(wilayaCode) {
    const desks: Desk[] = [];
    for (let page = 1; page <= 5; page++) {
      const body = await requestJson<Paged<{ center_id: number; name: string; address?: string; commune_name?: string }>>(NAME, `${BASE}/centers/`, {
        headers: headers(),
        query: { wilaya_id: wilayaCode, page, page_size: 100 },
      });
      for (const c of body?.data ?? []) desks.push({ id: String(c.center_id), name: c.name, address: c.address ?? null, commune: c.commune_name ?? null });
      if (!body?.has_more) break;
    }
    return desks;
  },

  async getLabel({ tracking, labelUrl }) {
    if (labelUrl) return { url: labelUrl };
    const body = await requestJson<{ label?: string; data?: { label?: string }[] }>(NAME, `${BASE}/parcels/${encodeURIComponent(tracking)}`, { headers: headers() });
    const url = body?.label ?? body?.data?.[0]?.label;
    return url ? { url } : null;
  },

  async cancel({ tracking }) {
    // Only possible while the parcel is still "En préparation".
    const body = await requestJson<{ tracking?: string; deleted?: boolean }[]>(NAME, `${BASE}/parcels/${encodeURIComponent(tracking)}`, {
      method: "DELETE",
      headers: headers(),
    });
    return Boolean(Array.isArray(body) && body.find((r) => r.tracking === tracking)?.deleted);
  },
};
