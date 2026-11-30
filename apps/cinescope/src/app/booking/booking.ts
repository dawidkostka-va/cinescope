import { seatId } from '../seat-map/auditorium';

/** A seat or a couch in the booking. A couch is booked as one item covering two columns. */
export type BookedItem =
  | { kind: 'seat'; row: number; column: number }
  | { kind: 'couch'; row: number; start: number; end: number };

/** The values of the checkout form. */
export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

/** The booking in progress, kept in `sessionStorage`. */
export interface Booking {
  screeningId: number;
  items: BookedItem[];
  /** The checkout form values as typed; absent until the form has been used. */
  checkout?: CheckoutValues;
  /** The customer's email address once the booking is paid. */
  paidEmail?: string;
}

const BOOKING_KEY = 'cinescope.booking';

/** Price of one couch in row 15. */
const COUCH_PRICE = 89;

/** Returns the booking in progress, or null when there is none or it cannot be read. */
export function readBooking(): Booking | null {
  const raw = sessionStorage.getItem(BOOKING_KEY);
  if (!raw) {
    return null;
  }
  try {
    const booking = JSON.parse(raw) as Booking;
    return typeof booking.screeningId === 'number' && Array.isArray(booking.items) ? booking : null;
  } catch {
    return null;
  }
}

export function writeBooking(booking: Booking): void {
  sessionStorage.setItem(BOOKING_KEY, JSON.stringify(booking));
}

/** Changes some fields of the booking in progress, keeping the others. */
export function updateBooking(changes: Partial<Booking>): void {
  const current = readBooking();
  if (current) {
    writeBooking({ ...current, ...changes });
  }
}

export function clearBooking(): void {
  sessionStorage.removeItem(BOOKING_KEY);
}

/** Identifies an item by its first seat identifier, e.g. `R7C12` or `R15C3` for couch 3-4. */
export function bookedItemId(item: BookedItem): string {
  return seatId(item.row, item.kind === 'seat' ? item.column : item.start);
}

/** Price of one item in PLN: a couch is priced as a whole, a seat by its row. */
export function priceOf(item: BookedItem): number {
  if (item.kind === 'couch') {
    return COUCH_PRICE;
  }
  if (item.row <= 5) {
    return 25;
  }
  if (item.row <= 10) {
    return 32;
  }
  return 39;
}

/** Total price of the items in PLN. */
export function totalOf(items: readonly BookedItem[]): number {
  return items.reduce((sum, item) => sum + priceOf(item), 0);
}

/** Seat identifiers of the items in summary order; a couch contributes both of its identifiers. */
export function seatIdsOf(items: readonly BookedItem[]): string[] {
  return sortItems(items).flatMap((item) =>
    item.kind === 'couch'
      ? [seatId(item.row, item.start), seatId(item.row, item.end)]
      : [seatId(item.row, item.column)],
  );
}

/** Formats an amount in PLN with two decimals, e.g. `25.00 PLN`. */
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} PLN`;
}

/** Describes an item by its seat: the column number, or `Couch <a>-<b>`. */
export function seatDescription(item: BookedItem): string {
  return item.kind === 'couch' ? `Couch ${item.start}-${item.end}` : `${item.column}`;
}

/** Orders items by row, then by column. */
export function sortItems(items: readonly BookedItem[]): BookedItem[] {
  const firstColumn = (item: BookedItem) => (item.kind === 'couch' ? item.start : item.column);
  return [...items].sort((a, b) => a.row - b.row || firstColumn(a) - firstColumn(b));
}
