import { clip, courierMessage, env, rawRequest, requestJson } from "./http";
import { CourierError, ShipmentRejected, type Courier, type Desk } from "./types";

// NOEST Express public API (https://app.noest-dz.com/api/public/...).
// Credentials go in the body (POST) or query (GET) as api_token + user_guid, plus a Bearer header.
// Env: NOEST_API_TOKEN, NOEST_USER_GUID.
const BASE = "https://app.noest-dz.com/api/public";
const NAME = "NOEST";

const creds = () => ({ api_token: env("NOEST_API_TOKEN"), user_guid: env("NOEST_USER_GUID") });
const headers = () => ({ Authorization: `Bearer ${env("NOEST_API_TOKEN")}` });

type Ok = { success?: boolean; tracking?: string; message?: string };
type Activity = { event_key?: string; status?: string; event?: string; date?: string; created_at?: string; by?: string; commune?: string };

export const noest: Courier = {
  id: "noest",
  label: "NOEST Express",
  needsDesk: () => true,
  configured: () => Boolean(env("NOEST_API_TOKEN") && env("NOEST_USER_GUID")),

  async createShipment(s) {
    if (s.deliveryType === "desk" && !s.deskId) throw new ShipmentRejected("Choose a NOEST desk first.");
    const created = await requestJson<Ok>(NAME, `${BASE}/create/order`, {
      headers: headers(),
      body: {
        ...creds(),
        reference: s.reference,
        client: s.fullName,
        phone: s.phone,
        adresse: s.address || s.communeName,
        wilaya_id: s.wilayaCode,
        commune: s.communeName,
        montant: s.codAmount, // order total, delivery included
        produit: clip(s.productText, 250),
        type_id: 1, // 1 = normal delivery
        poids: Math.max(1, Math.ceil(s.weightKg)),
        stop_desk: s.deliveryType === "desk" ? 1 : 0,
        ...(s.deliveryType === "desk" ? { station_code: s.deskId } : {}),
        can_open: 0,
        ...(s.note ? { remarque: clip(s.note, 250) } : {}),
      },
    });
    if (created?.success === false && !created.tracking) throw new ShipmentRejected(`${NAME}: ${courierMessage(created, "the order was refused.")}`);

    if (!created?.tracking) throw new CourierError(`${NAME}: create response did not establish a parcel reference.`);

    // NOEST ignores an order until it is validated: until then it is an editable draft.
    try {
      const valid = await requestJson<Ok>(NAME, `${BASE}/valid/order`, { headers: headers(), body: { ...creds(), tracking: created.tracking } });
      if (!valid?.success) throw new CourierError(courierMessage(valid, "validation refused"));
    } catch (e) {
      const why = e instanceof Error ? e.message : "validation failed";
      return { tracking: created.tracking, warning: `Created as a draft but not validated (${why}). Validate it in the NOEST dashboard.` };
    }
    return { tracking: created.tracking };
  },

  async getStatus({ tracking }) {
    const body = await requestJson<Record<string, { activity?: Activity[] }> & { success?: boolean }>(NAME, `${BASE}/get/trackings/info`, {
      headers: headers(),
      body: { ...creds(), trackings: [tracking] },
    });
    const row = (body as Record<string, { activity?: Activity[] }>)?.[tracking];
    const events = row?.activity ?? [];
    const last = events
      .slice()
      .sort((a, b) => (b.date ?? b.created_at ?? "").localeCompare(a.date ?? a.created_at ?? ""))[0];
    if (!last) return null;
    const date = last.date ?? last.created_at ?? null;
    return { status: last.event ?? last.event_key ?? last.status ?? "Updated", at: date ? new Date(date).toISOString() : null, location: last.by ?? last.commune ?? null };
  },

  async listDesks(wilayaCode) {
    const body = await requestJson<unknown>(NAME, `${BASE}/desks`, { headers: headers(), query: creds() });
    const rows: Record<string, unknown>[] = Array.isArray(body)
      ? body
      : Object.entries((body ?? {}) as Record<string, Record<string, unknown>>).map(([code, v]) => ({ code, ...v }));
    const desks: Desk[] = [];
    for (const r of rows) {
      const code = String(r.code ?? "");
      const wilaya = Number(r.wilaya_id ?? Number.parseInt(code, 10));
      if (code && wilaya === wilayaCode) desks.push({ id: code, name: String(r.name ?? code), address: (r.address as string) ?? null });
    }
    return desks;
  },

  async getLabel({ tracking }) {
    const res = await rawRequest(NAME, `${BASE}/get/order/label`, { headers: { ...headers(), Accept: "application/pdf" }, query: { ...creds(), tracking } });
    const buf = await res.arrayBuffer();
    const head = new TextDecoder().decode(buf.slice(0, 4));
    if (!res.ok || head !== "%PDF") throw new CourierError(`${NAME}: couldn't get the label. ${courierMessage(new TextDecoder().decode(buf.slice(0, 300)), "")}`.trim());
    return { pdf: buf };
  },

  async cancel({ tracking }) {
    const body = await requestJson<Ok>(NAME, `${BASE}/delete/order`, { headers: headers(), body: { ...creds(), tracking } });
    return Boolean(body?.success);
  },
};
