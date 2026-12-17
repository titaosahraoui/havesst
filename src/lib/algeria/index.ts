// Algeria's 69 wilayas (Law 26-06, JO n° 25 of 5 April 2026) and 1,541 communes.
// Names and codes from the geoalgeria dataset (MIT, see GEOALGERIA-LICENSE.txt).
// The browser loads one wilaya's communes at a time from /public/geo/communes/<code>.json.
import wilayasData from "./wilayas.json";

export type Wilaya = { code: number; fr: string; ar: string };
export type Commune = { id: number; fr: string; ar: string };

export const WILAYAS: Wilaya[] = wilayasData;

export function wilayaLabel(w: Wilaya) {
  return `${String(w.code).padStart(2, "0")} - ${w.fr}`;
}

export function getWilaya(code: number) {
  return WILAYAS.find((w) => w.code === code);
}

export const communesUrl = (wilayaCode: number) => `/geo/communes/${wilayaCode}.json`;
