import { isCouch, SeatUnit } from './selection';

/** Prices in PLN (spec 5.4). A couch is priced as a whole, not per seat. */
export const COUCH_PRICE = 89;
const FRONT_PRICE = 25;
const MIDDLE_PRICE = 32;
const BACK_PRICE = 39;

/** The price of one seat or couch: rows 1–5 and 6–10, then 11–14; a couch is always row 15. */
export function unitPrice(unit: SeatUnit): number {
  if (isCouch(unit)) {
    return COUCH_PRICE;
  }
  if (unit.row <= 5) {
    return FRONT_PRICE;
  }
  if (unit.row <= 10) {
    return MIDDLE_PRICE;
  }
  return BACK_PRICE;
}

export function totalPrice(units: readonly SeatUnit[]): number {
  return units.reduce((sum, unit) => sum + unitPrice(unit), 0);
}

/** Two decimals and the currency suffix, e.g. `25.00 PLN`. */
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} PLN`;
}
