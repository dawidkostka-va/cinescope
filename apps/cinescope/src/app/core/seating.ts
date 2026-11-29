import { BookedItem } from './models';

export const ROW_COUNT = 15;
export const COUCH_ROW = 15;
export const MAX_SEATS = 10;

export type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

export interface SeatCell {
  row: number;
  from: number;
  to: number;
}

export type RowPart = { kind: 'cell'; cell: SeatCell } | { kind: 'aisle' } | { kind: 'entrance' };

export interface AuditoriumRow {
  row: number;
  parts: RowPart[];
}

const BLOCKS: [number, number][] = [
  [1, 4],
  [5, 20],
  [21, 24],
];

function blockCells(row: number, from: number, to: number): RowPart[] {
  const parts: RowPart[] = [];
  const step = row === COUCH_ROW ? 2 : 1;
  for (let column = from; column <= to; column += step) {
    parts.push({ kind: 'cell', cell: { row, from: column, to: column + step - 1 } });
  }
  return parts;
}

function buildRow(row: number): AuditoriumRow {
  const [left, middle, right] = BLOCKS;
  const hasEntrance = row <= 10;
  return {
    row,
    parts: [
      ...(hasEntrance ? [{ kind: 'entrance' } as RowPart] : blockCells(row, left[0], left[1])),
      { kind: 'aisle' },
      ...blockCells(row, middle[0], middle[1]),
      { kind: 'aisle' },
      ...blockCells(row, right[0], right[1]),
    ],
  };
}

export const AUDITORIUM: AuditoriumRow[] = Array.from({ length: ROW_COUNT }, (_, i) => buildRow(i + 1));

export const isCouch = (item: SeatCell): boolean => item.row === COUCH_ROW;

export const isAccessible = (item: SeatCell): boolean => item.row === 1 && item.from >= 10 && item.from <= 15;

export const itemSize = (item: BookedItem): number => item.to - item.from + 1;

export const sameItem = (a: BookedItem, b: BookedItem): boolean => a.row === b.row && a.from === b.from;

export const totalSeats = (items: BookedItem[]): number => items.reduce((sum, item) => sum + itemSize(item), 0);

export function seatIds(item: BookedItem): string[] {
  const ids: string[] = [];
  for (let column = item.from; column <= item.to; column++) {
    ids.push(`R${item.row}C${column}`);
  }
  return ids;
}

export function compareItems(a: BookedItem, b: BookedItem): number {
  return a.row - b.row || a.from - b.from;
}

export function itemPrice(item: BookedItem): number {
  if (item.row === COUCH_ROW) {
    return 89;
  }
  if (item.row <= 5) {
    return 25;
  }
  if (item.row <= 10) {
    return 32;
  }
  return 39;
}

export const totalPrice = (items: BookedItem[]): number => items.reduce((sum, item) => sum + itemPrice(item), 0);

export const formatPrice = (value: number): string => `${value.toFixed(2)} PLN`;

/** Column label used in the selected-seats panel: `12` or `1-2`. */
export const columnLabel = (item: BookedItem): string => (item.to > item.from ? `${item.from}-${item.to}` : `${item.from}`);

export function selectedRowLines(items: BookedItem[]): { row: number; text: string }[] {
  const rows = [...new Set(items.map((item) => item.row))].sort((a, b) => a - b);
  return rows.map((row) => ({
    row,
    text: `Row ${row}: ${items
      .filter((item) => item.row === row)
      .sort(compareItems)
      .map(columnLabel)
      .join(', ')}`,
  }));
}
