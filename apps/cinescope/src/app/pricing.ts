import { Cell } from './seat-map/auditorium';

/** Price of one couch in PLN; a couch is priced as a whole, not per seat. */
const COUCH_PRICE = 89;

/** Price of one seat in PLN, by row. */
export function seatPrice(row: number): number {
  if (row <= 5) {
    return 25;
  }
  if (row <= 10) {
    return 32;
  }
  // Rows 11 to 14; row 15 holds only couches.
  return 39;
}

/** Price in PLN of a seat or couch of the given row. */
export function priceOf(row: number, cell: Cell): number {
  return cell.kind === 'couch' ? COUCH_PRICE : seatPrice(row);
}

/** Formats an amount in PLN with two decimals, e.g. `25.00 PLN`. */
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} PLN`;
}
