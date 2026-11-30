import { AuditoriumCell } from './seat-selection/auditorium';

const COUCH_PRICE = 89;

/** Price in PLN of a seat or couch: a couch is priced as a whole, a seat by its row. */
export function cellPrice(cell: AuditoriumCell): number {
  if (cell.kind === 'couch') {
    return COUCH_PRICE;
  }
  if (cell.row <= 5) {
    return 25;
  }
  if (cell.row <= 10) {
    return 32;
  }
  return 39;
}

/** Prints an amount with two decimals and the `PLN` suffix, e.g. `25.00 PLN`. */
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} PLN`;
}
