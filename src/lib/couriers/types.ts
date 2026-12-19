import type { CourierId } from "@/types/database";

export type { CourierId };

export type ShipmentInput = {
  reference: string; // our order reference, e.g. HV-001042
  fullName: string;
  firstName: string;
  lastName: string;
  phone: string; // 0XXXXXXXXX
  address: string;
  wilayaCode: number;
  wilayaName: string;
  communeName: string; // as the courier spells it (editable before sending)
  products: { name: string; quantity: number; unitPrice: number }[]; // unitPrice in DA
  productText: string; // short "2 x Hoodie (Green / M)" summary
  codAmount: number; // DA the courier collects: the order total, delivery included
  weightKg: number;
  deliveryType: "home" | "desk";
  deskId: string | null; // the courier's own desk / centre / hub id
  note: string | null;
};

export type ShipmentResult = {
  tracking: string;
  shipmentId?: string | null; // courier id when it differs from the tracking number
  labelUrl?: string | null;
  warning?: string | null; // created, but something needs attention
};

export type CourierStatus = { status: string; at: string | null; location?: string | null };

export type Desk = { id: string; name: string; address?: string | null; commune?: string | null };

// A printable label: a URL to open, or a PDF we stream to the admin.
export type CourierLabel = { url: string } | { pdf: ArrayBuffer };

export type ShipmentRef = { tracking: string; shipmentId: string | null; labelUrl: string | null };

export interface Courier {
  id: CourierId;
  label: string;
  /** All required environment variables are set. */
  configured(): boolean;
  /** Stop-desk orders need a desk picked from listDesks(). */
  needsDesk(): boolean;
  createShipment(input: ShipmentInput): Promise<ShipmentResult>;
  getStatus(ref: ShipmentRef): Promise<CourierStatus | null>;
  listDesks(wilayaCode: number): Promise<Desk[]>;
  /** null when the courier has no label API (print it from their dashboard). */
  getLabel(ref: ShipmentRef): Promise<CourierLabel | null>;
  /** null when the courier can't cancel through its API. */
  cancel(ref: ShipmentRef): Promise<boolean | null>;
}

/** An error whose message is safe to show to the shop team. */
export class CourierError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CourierError";
  }
}

/** The provider explicitly rejected creation before assigning a parcel. */
export class ShipmentRejected extends CourierError {}
