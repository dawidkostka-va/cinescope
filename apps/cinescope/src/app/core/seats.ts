export const MAX_SEATS = 10;
export const COUCH_ROW = 15;
export const ROW_COUNT = 15;
export const COLUMN_COUNT = 24;

export interface BookingItem {
  row: number;
  colStart: number;
  colEnd: number;
  couch: boolean;
  ids: string[];
  price: number;
}

export const seatId = (row: number, col: number) => `R${row}C${col}`;

export function parseSeatId(id: string): { row: number; col: number } {
  const m = /^R(\d+)C(\d+)$/.exec(id);
  return { row: Number(m?.[1]), col: Number(m?.[2]) };
}

export function seatPrice(row: number): number {
  if (row <= 5) return 25;
  if (row <= 10) return 32;
  return 39;
}

export const COUCH_PRICE = 89;

export function formatPrice(n: number): string {
  return `${n.toFixed(2)} PLN`;
}

export function itemsFromSeats(seats: string[]): BookingItem[] {
  const items = new Map<string, BookingItem>();
  for (const id of seats) {
    const { row, col } = parseSeatId(id);
    if (row === COUCH_ROW) {
      const start = col % 2 === 1 ? col : col - 1;
      const key = `${row}:${start}`;
      if (!items.has(key)) {
        items.set(key, {
          row,
          colStart: start,
          colEnd: start + 1,
          couch: true,
          ids: [seatId(row, start), seatId(row, start + 1)],
          price: COUCH_PRICE,
        });
      }
    } else {
      items.set(id, { row, colStart: col, colEnd: col, couch: false, ids: [id], price: seatPrice(row) });
    }
  }
  return [...items.values()].sort((a, b) => a.row - b.row || a.colStart - b.colStart);
}
