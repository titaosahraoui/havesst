import "server-only";
import communesData from "./communes.json";
import type { Commune } from "./index";

const byWilaya = communesData as Record<string, Commune[]>;

// Server-side check that a commune really belongs to the chosen wilaya.
export function findCommune(wilayaCode: number, communeId: number) {
  return byWilaya[String(wilayaCode)]?.find((c) => c.id === communeId);
}
