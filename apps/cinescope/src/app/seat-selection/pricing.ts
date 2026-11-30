// Ticket prices (spec section 5.4).

import { SeatUnit } from './auditorium';

const COUCH_PRICE = 89;
const FRONT_PRICE = 25;
const MIDDLE_PRICE = 32;
const BACK_PRICE = 39;

/** Price of one seat or couch. A couch is priced as a whole, not per seat. */
export function unitPrice(unit: SeatUnit): number {
  if (unit.couch) {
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

/** Two decimals and the `PLN` suffix, e.g. `25.00 PLN`. */
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} PLN`;
}
