export const MAX_SEATS = 10;
export const ROW_COUNT = 15;
export const COUCH_ROW = 15;

export interface SeatCell {
  kind: 'seat';
  row: number;
  column: number;
  ids: string[];
}

export interface CouchCell {
  kind: 'couch';
  row: number;
  column: number;
  columnEnd: number;
  ids: string[];
}

export type Cell = SeatCell | CouchCell;

export interface BookingItem {
  row: number;
  columnStart: number;
  columnEnd: number;
  isCouch: boolean;
  ids: string[];
  price: number;
}

export const seatId = (row: number, column: number) => `R${row}C${column}`;

export function priceOf(row: number): number {
  if (row === COUCH_ROW) return 89;
  if (row <= 5) return 25;
  if (row <= 10) return 32;
  return 39;
}

export function formatPrice(value: number): string {
  return `${value.toFixed(2)} PLN`;
}

export function isAccessible(row: number, column: number): boolean {
  return row === 1 && column >= 10 && column <= 15;
}

export function gridColumn(column: number): number {
  if (column <= 4) return column + 1;
  if (column <= 20) return column + 2;
  return column + 3;
}

function buildRow(row: number): Cell[] {
  if (row === COUCH_ROW) {
    return Array.from({ length: 12 }, (_, i): CouchCell => {
      const column = i * 2 + 1;
      return { kind: 'couch', row, column, columnEnd: column + 1, ids: [seatId(row, column), seatId(row, column + 1)] };
    });
  }
  const first = row <= 10 ? 5 : 1;
  return Array.from({ length: 24 - first + 1 }, (_, i): SeatCell => {
    const column = first + i;
    return { kind: 'seat', row, column, ids: [seatId(row, column)] };
  });
}

export const ROWS: { row: number; cells: Cell[] }[] = Array.from({ length: ROW_COUNT }, (_, i) => ({
  row: i + 1,
  cells: buildRow(i + 1),
}));

export function toItems(seats: string[]): BookingItem[] {
  const parsed = seats
    .map((id) => /^R(\d+)C(\d+)$/.exec(id))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ row: Number(m[1]), column: Number(m[2]) }))
    .sort((a, b) => a.row - b.row || a.column - b.column);

  const items: BookingItem[] = [];
  for (const { row, column } of parsed) {
    if (row === COUCH_ROW) {
      const start = column % 2 === 1 ? column : column - 1;
      if (items.some((i) => i.row === row && i.columnStart === start)) continue;
      items.push({
        row,
        columnStart: start,
        columnEnd: start + 1,
        isCouch: true,
        ids: [seatId(row, start), seatId(row, start + 1)],
        price: priceOf(row),
      });
    } else {
      items.push({ row, columnStart: column, columnEnd: column, isCouch: false, ids: [seatId(row, column)], price: priceOf(row) });
    }
  }
  return items;
}

export function seatDescription(item: BookingItem): string {
  return item.isCouch ? `Couch ${item.columnStart}-${item.columnEnd}` : String(item.columnStart);
}

export function panelLines(items: BookingItem[]): { row: number; text: string }[] {
  const byRow = new Map<number, string[]>();
  for (const item of items) {
    const label = item.isCouch ? `${item.columnStart}-${item.columnEnd}` : String(item.columnStart);
    byRow.set(item.row, [...(byRow.get(item.row) ?? []), label]);
  }
  return [...byRow.entries()].map(([row, labels]) => ({ row, text: `Row ${row}: ${labels.join(', ')}` }));
}
