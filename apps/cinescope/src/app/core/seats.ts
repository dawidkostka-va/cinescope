export const ROW_COUNT = 15;
export const COLUMN_COUNT = 24;
export const COUCH_ROW = 15;
export const MAX_SEATS = 10;

export type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

export interface BookingItem {
  row: number;
  columnStart: number;
  columnEnd: number;
  couch: boolean;
  ids: string[];
  price: number;
}

export const seatId = (row: number, column: number) => `R${row}C${column}`;

export const itemKey = (row: number, columnStart: number) => `${row}-${columnStart}`;

export function isAccessible(row: number, column: number): boolean {
  return row === 1 && column >= 10 && column <= 15;
}

export function priceFor(row: number, couch: boolean): number {
  if (couch) return 89;
  if (row <= 5) return 25;
  if (row <= 10) return 32;
  return 39;
}

export function formatPrice(value: number): string {
  return value.toFixed(2);
}

export function makeItem(row: number, columnStart: number): BookingItem {
  const couch = row === COUCH_ROW;
  const columnEnd = couch ? columnStart + 1 : columnStart;
  const ids = couch
    ? [seatId(row, columnStart), seatId(row, columnEnd)]
    : [seatId(row, columnStart)];
  return { row, columnStart, columnEnd, couch, ids, price: priceFor(row, couch) };
}

export function itemsFromSeatIds(seatIds: string[]): BookingItem[] {
  const items = new Map<string, BookingItem>();
  for (const id of seatIds) {
    const match = /^R(\d+)C(\d+)$/.exec(id);
    if (!match) continue;
    const row = Number(match[1]);
    const column = Number(match[2]);
    const start = row === COUCH_ROW && column % 2 === 0 ? column - 1 : column;
    items.set(itemKey(row, start), makeItem(row, start));
  }
  return [...items.values()].sort((a, b) => a.row - b.row || a.columnStart - b.columnStart);
}

export function seatDescription(item: BookingItem): string {
  return item.couch ? `Couch ${item.columnStart}-${item.columnEnd}` : String(item.columnStart);
}

export function seatCount(items: BookingItem[]): number {
  return items.reduce((sum, item) => sum + item.ids.length, 0);
}
