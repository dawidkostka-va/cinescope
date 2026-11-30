import { AuditoriumCell } from './seat-map/auditorium';

/** Price in PLN of one seat in rows 1–5 (including accessible seats), 6–10, 11–14 (section 5.4). */
const SEAT_PRICE_BY_ROW: readonly { lastRow: number; price: number }[] = [
  { lastRow: 5, price: 25 },
  { lastRow: 10, price: 32 },
  { lastRow: 14, price: 39 },
];

/** Price of one couch in row 15, per couch rather than per seat. */
const COUCH_PRICE = 89;

/** Price in PLN of a seat or couch as a whole. */
export function priceOf(cell: AuditoriumCell): number {
  if (cell.kind === 'couch') {
    return COUCH_PRICE;
  }
  const band = SEAT_PRICE_BY_ROW.find((entry) => cell.row <= entry.lastRow);
  if (!band) {
    throw new Error(`no seat price for row ${cell.row}`);
  }
  return band.price;
}

/** Formats an amount in PLN with two decimals and the `PLN` suffix, e.g. `25.00 PLN`. */
export function formatPrice(pln: number): string {
  return `${pln.toFixed(2)} PLN`;
}
