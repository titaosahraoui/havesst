// Amounts are stored as integers in the smallest unit (centimes for DZD: 5 500 DA = 550000).
// DZD is shown without centimes, Algerian style: "5 500 DA".
export function formatMoney(cents: number, currency = "DZD", locale = "fr-DZ") {
  const wholeUnits = currency === "DZD";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: wholeUnits ? 0 : undefined,
    maximumFractionDigits: wholeUnits ? 0 : undefined,
  }).format(cents / 100);
}

export const toCents = (amount: number) => Math.round(amount * 100);
