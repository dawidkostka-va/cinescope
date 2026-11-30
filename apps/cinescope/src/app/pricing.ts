import { COUCH_ROW, CouchCell, SeatCell, parseSeatId } from './seat-selection/auditorium';

/** Price in PLN of one couch, which covers two seats (section 5.4). */
const COUCH_PRICE = 89;

/** Price in PLN of one regular seat in the given row (section 5.4). */
function seatPrice(row: number): number {
  if (row <= 5) {
    return 25;
  }
  if (row <= 10) {
    return 32;
  }
  return 39;
}

/** Price in PLN of a seat or couch in row `row`. */
export function cellPrice(row: number, cell: SeatCell | CouchCell): number {
  return cell.kind === 'couch' ? COUCH_PRICE : seatPrice(row);
}

/**
 * Price in PLN of a booking given its seat identifiers. Every seat of row 15 belongs to a couch,
 * and a couch's two identifiers are both in the booking, so each identifier there is half a couch.
 */
export function bookingTotal(seatIds: readonly string[]): number {
  return seatIds.reduce((sum, id) => {
    const { row } = parseSeatId(id);
    return sum + (row === COUCH_ROW ? COUCH_PRICE / 2 : seatPrice(row));
  }, 0);
}

/** Prices are printed with two decimals and the `PLN` suffix, e.g. `25.00 PLN`. */
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} PLN`;
}
