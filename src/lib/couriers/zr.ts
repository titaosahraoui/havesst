import { clip, courierMessage, env, requestJson } from "./http";
import { CourierError, ShipmentRejected, type Courier, type CourierStatus, type Desk, type ShipmentInput, type ShipmentResult } from "./types";

// ZR Express runs two platforms:
//  - new (https://api.zrexpress.app/api/v1): headers X-Api-Key (Secret Key) + X-Tenant (Tenant ID).
//    Env: ZR_API_KEY, ZR_TENANT_ID. Used when both are set.
//  - legacy Procolis (https://procolis.com/api_v1): headers token + key.
//    Env: ZR_TOKEN, ZR_KEY. Accounts linked before the new platform.
const NEW_BASE = "https://api.zrexpress.app/api/v1";
const LEGACY_BASE = "https://procolis.com/api_v1";
const NAME = "ZR Express";

const isNew = () => Boolean(env("ZR_API_KEY") && env("ZR_TENANT_ID"));
const isLegacy = () => Boolean(env("ZR_TOKEN") && env("ZR_KEY"));
const newHeaders = () => ({ "X-Api-Key": env("ZR_API_KEY"), "X-Tenant": env("ZR_TENANT_ID") });
const legacyHeaders = () => ({ token: env("ZR_TOKEN"), key: env("ZR_KEY") });

// ---------------------------------------------------------------- new platform
type Territory = { id: string; code?: string | number; name?: string; level?: string; parentId?: string | null; delivery?: { hasPickupPoint?: boolean } };

async function searchTerritories(keyword: string, pickupPoints = false): Promise<Territory[]> {
  const body = await requestJson<{ items?: Territory[] }>(NAME, `${NEW_BASE}/territories/search`, {
    headers: newHeaders(),
    body: { keyword, pageSize: 100, pageNumber: 1, ...(pickupPoints ? { deliveryType: { value: "pickup-point" } } : {}) },
  });
  return body?.items ?? [];
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

async function findCity(wilayaCode: number, wilayaName: string) {
  const city = (await searchTerritories(wilayaName)).find((t) => t.level === "wilaya" && Number(t.code) === wilayaCode);
  if (!city) throw new ShipmentRejected(`${NAME}: wilaya ${wilayaCode} (${wilayaName}) wasn't found in ZR's list.`);
  return city;
}

async function createNew(s: ShipmentInput): Promise<ShipmentResult> {
  const city = await findCity(s.wilayaCode, s.wilayaName);
  let districtId: string;
  if (s.deliveryType === "desk") {
    if (!s.deskId) throw new ShipmentRejected("Choose a ZR Express pickup point first.");
    districtId = s.deskId;
  } else {
    const wanted = norm(s.communeName);
    const inCity = (await searchTerritories(s.communeName)).filter((t) => t.parentId === city.id);
    const district = inCity.find((t) => norm(t.name ?? "") === wanted) ?? inCity[0];
    if (!district) throw new ShipmentRejected(`${NAME}: commune "${s.communeName}" wasn't found in ${s.wilayaName}. Check the spelling.`);
    districtId = district.id;
  }

  const customer = await requestJson<{ id?: string }>(NAME, `${NEW_BASE}/customers/individual`, {
    headers: newHeaders(),
    body: { name: s.fullName, phone: { number1: s.phone } },
  });
  if (!customer?.id) throw new ShipmentRejected(`${NAME}: ${courierMessage(customer, "couldn't create the customer.")}`);

  const parcel = await requestJson<{ id?: string }>(NAME, `${NEW_BASE}/parcels`, {
    headers: newHeaders(),
    body: {
      customer: { customerId: customer.id, name: s.fullName, phone: s.phone },
      deliveryAddress: { cityTerritoryId: city.id, districtTerritoryId: districtId, street: s.address || s.communeName },
      deliveryType: s.deliveryType === "desk" ? "pickup-point" : "home",
      ...(s.deliveryType === "desk" ? { hubId: s.deskId } : {}),
      amount: s.codAmount, // order total, delivery included
      description: clip(s.productText, 100),
      externalId: s.reference,
      orderedProducts: s.products.map((p) => ({ productName: clip(p.name, 100), quantity: p.quantity, unitPrice: p.unitPrice, stockType: "none" })),
    },
  });
  if (!parcel?.id) throw new CourierError(`${NAME}: ${courierMessage(parcel, "the parcel was refused.")}`);

  const created = await requestJson<{ trackingNumber?: string }>(NAME, `${NEW_BASE}/parcels/${parcel.id}`, { headers: newHeaders() }).catch(() => null);
  if (!created?.trackingNumber) {
    // The parcel exists; keep its id so the team can find it in the ZR dashboard.
    return { tracking: parcel.id, shipmentId: parcel.id, warning: "ZR created the parcel but hasn't given a tracking number yet. Refresh the status later." };
  }
  return { tracking: created.trackingNumber, shipmentId: parcel.id };
}

// ---------------------------------------------------------------- legacy Procolis
type LegacyRow = { MessageRetour?: string; Tracking?: string; Situation?: string; DateH_Action?: string };

async function createLegacy(s: ShipmentInput): Promise<ShipmentResult> {
  const body = await requestJson<{ Colis?: LegacyRow[] } | LegacyRow[]>(NAME, `${LEGACY_BASE}/add_colis`, {
    headers: legacyHeaders(),
    body: {
      Colis: [
        {
          Tracking: "",
          TypeLivraison: s.deliveryType === "desk" ? "1" : "0", // 0 = home, 1 = stop-desk
          TypeColis: "0",
          Confrimee: "1", // sic: the API's own spelling
          Client: s.fullName,
          MobileA: s.phone,
          MobileB: "",
          Adresse: s.address || s.communeName,
          IDWilaya: String(s.wilayaCode),
          Commune: s.communeName,
          Total: String(s.codAmount), // order total, delivery included
          Note: s.note ?? "",
          // Client libraries disagree on these two names, so both spellings are sent.
          TProduit: clip(s.productText, 250),
          Produit: clip(s.productText, 250),
          id_Externe: s.reference,
          ID_Externe: s.reference,
          Source: "",
        },
      ],
    },
  });
  const row = Array.isArray(body) ? body[0] : body?.Colis?.[0];
  if (row?.MessageRetour !== "Good" || !row.Tracking) throw new CourierError(`${NAME}: ${courierMessage(row ?? body, "the parcel was refused.")}`);
  return { tracking: row.Tracking };
}

// ---------------------------------------------------------------- courier
export const zr: Courier = {
  id: "zr",
  label: "ZR Express",
  configured: () => isNew() || isLegacy(),
  needsDesk: () => isNew(), // the legacy API takes stop-desk orders without a desk id

  createShipment: (s) => (isNew() ? createNew(s) : createLegacy(s)),

  async getStatus({ tracking }): Promise<CourierStatus | null> {
    if (isNew()) {
      const body = await requestJson<{ newState?: { name?: string; description?: string }; createdAt?: string }[] | { items?: { newState?: { name?: string; description?: string }; createdAt?: string }[] }>(
        NAME,
        `${NEW_BASE}/parcels/${encodeURIComponent(tracking)}/state-history`,
        { headers: newHeaders() },
      );
      const list = Array.isArray(body) ? body : (body?.items ?? []);
      const last = list.slice().sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))[0];
      if (!last?.newState) return null;
      return { status: last.newState.description || last.newState.name || "Updated", at: last.createdAt ?? null };
    }
    const body = await requestJson<{ Colis?: LegacyRow[] }>(NAME, `${LEGACY_BASE}/lire`, { headers: legacyHeaders(), body: { Colis: [{ Tracking: tracking }] } });
    const row = body?.Colis?.[0];
    return row?.Situation ? { status: row.Situation, at: row.DateH_Action ? new Date(row.DateH_Action).toISOString() : null } : null;
  },

  async listDesks(wilayaCode): Promise<Desk[]> {
    if (!isNew()) return [];
    const { WILAYAS } = await import("@/lib/algeria");
    const name = WILAYAS.find((w) => w.code === wilayaCode)?.fr ?? String(wilayaCode);
    const city = await findCity(wilayaCode, name);
    const points = await searchTerritories(name, true);
    return points
      .filter((t) => t.parentId === city.id && t.delivery?.hasPickupPoint !== false)
      .map((t) => ({ id: t.id, name: t.name ?? t.id }));
  },

  async getLabel({ tracking }) {
    if (!isNew()) return null; // legacy: print from the ZR dashboard
    const body = await requestJson<{ parcelLabelFiles?: { fileUrl?: string }[] }>(NAME, `${NEW_BASE}/parcels/labels/individual/pdf`, {
      headers: newHeaders(),
      body: { trackingNumbers: [tracking], format: "a6" },
    });
    const url = body?.parcelLabelFiles?.[0]?.fileUrl;
    return url ? { url } : null;
  },

  async cancel({ tracking }) {
    if (!isNew()) return null;
    const body = await requestJson<{ successCount?: number }>(NAME, `${NEW_BASE}/parcels/bulk/by-tracking-number`, {
      headers: newHeaders(),
      body: { trackingNumbers: [tracking] },
    });
    return body?.successCount === 1;
  },
};
