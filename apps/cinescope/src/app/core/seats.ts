import { SeatItem } from './models';

export const ROWS = 15;
export const COUCH_ROW = 15;
export const MAX_SEATS = 10;

export const isCouch = (item: SeatItem): boolean => item.row === COUCH_ROW;

export const seatKey = (item: SeatItem): string => `${item.row}:${item.column}`;

export const sameSeat = (a: SeatItem, b: SeatItem): boolean => a.row === b.row && a.column === b.column;

export const seatCount = (items: SeatItem[]): number =>
  items.reduce((sum, item) => sum + (isCouch(item) ? 2 : 1), 0);

export function sortSeats(items: SeatItem[]): SeatItem[] {
  return [...items].sort((a, b) => a.row - b.row || a.column - b.column);
}

export function seatIds(item: SeatItem): string[] {
  const ids = [`R${item.row}C${item.column}`];
  if (isCouch(item)) {
    ids.push(`R${item.row}C${item.column + 1}`);
  }
  return ids;
}

/** A seat is its column number, a couch is `<a>-<b>`. */
export const seatLabel = (item: SeatItem): string =>
  isCouch(item) ? `${item.column}-${item.column + 1}` : String(item.column);

export function seatPrice(item: SeatItem): number {
  if (isCouch(item)) {
    return 89;
  }
  if (item.row <= 5) {
    return 25;
  }
  return item.row <= 10 ? 32 : 39;
}

export const totalPrice = (items: SeatItem[]): number => items.reduce((sum, item) => sum + seatPrice(item), 0);

export const formatAmount = (value: number): string => value.toFixed(2);

export const formatPrice = (value: number): string => `${formatAmount(value)} PLN`;
