import "server-only";
import { noest } from "./noest";
import { testCourier } from "./test-courier";
import type { Courier, CourierId } from "./types";
import { yalidine } from "./yalidine";
import { zr } from "./zr";

export * from "./types";

const ALL: Courier[] = [yalidine, zr, noest, testCourier];

export const COURIER_LABELS: Record<CourierId, string> = { yalidine: "Yalidine", zr: "ZR Express", noest: "NOEST Express", test: "Test courier" };

export function getCourier(id: string): Courier | null {
  return ALL.find((c) => c.id === id) ?? null;
}

/** Couriers whose API keys are set in the environment. */
export function configuredCouriers() {
  return ALL.filter((c) => c.configured()).map((c) => ({ id: c.id, label: c.label, needsDesk: c.needsDesk() }));
}

/** For the Settings page: which couriers are connected (never the keys). */
export function courierConnections() {
  return ALL.filter((c) => c.id !== "test").map((c) => ({ id: c.id, label: c.label, connected: c.configured() }));
}
