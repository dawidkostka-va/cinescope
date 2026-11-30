export const ROWS = 15;
export const COLUMNS = 24;
export const COUCH_ROW = 15;
export const MAX_SEATS = 10;

export interface Cell {
  row: number;
  colStart: number;
  colEnd: number;
  accessible: boolean;
}

export type Part = { kind: 'cell'; cell: Cell } | { kind: 'aisle' } | { kind: 'entrance' };

export interface RowModel {
  row: number;
  parts: Part[];
}

export interface Item {
  row: number;
  colStart: number;
  colEnd: number;
  ids: string[];
  price: number;
}

export type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

export function parseSeatId(id: string): { row: number; column: number } {
  const match = /^R(\d+)C(\d+)$/.exec(id);
  return match ? { row: Number(match[1]), column: Number(match[2]) } : { row: 0, column: 0 };
}

export function seatPrice(row: number): number {
  if (row <= 5) return 25;
  if (row <= 10) return 32;
  return 39;
}

export const COUCH_PRICE = 89;

export function formatPrice(value: number): string {
  return `${value.toFixed(2)} PLN`;
}

export function cellIds(cell: Cell): string[] {
  const ids: string[] = [];
  for (let c = cell.colStart; c <= cell.colEnd; c++) {
    ids.push(seatId(cell.row, c));
  }
  return ids;
}

export function isCouch(cell: { row: number }): boolean {
  return cell.row === COUCH_ROW;
}

function buildCells(row: number, from: number, to: number): Cell[] {
  const cells: Cell[] = [];
  if (row === COUCH_ROW) {
    for (let c = from; c < to; c += 2) {
      cells.push({ row, colStart: c, colEnd: c + 1, accessible: false });
    }
  } else {
    for (let c = from; c <= to; c++) {
      cells.push({ row, colStart: c, colEnd: c, accessible: row === 1 && c >= 10 && c <= 15 });
    }
  }
  return cells;
}

export function buildAuditorium(): RowModel[] {
  const rows: RowModel[] = [];
  for (let row = 1; row <= ROWS; row++) {
    const toParts = (cells: Cell[]): Part[] => cells.map((cell) => ({ kind: 'cell', cell }));
    const left: Part[] = row <= 10 ? [{ kind: 'entrance' }] : toParts(buildCells(row, 1, 4));
    rows.push({
      row,
      parts: [
        ...left,
        { kind: 'aisle' },
        ...toParts(buildCells(row, 5, 20)),
        { kind: 'aisle' },
        ...toParts(buildCells(row, 21, 24)),
      ],
    });
  }
  return rows;
}

export function itemsFromSeats(seats: string[]): Item[] {
  const parsed = seats
    .map((id) => ({ id, ...parseSeatId(id) }))
    .sort((a, b) => a.row - b.row || a.column - b.column);
  const items: Item[] = [];
  for (const seat of parsed) {
    if (seat.row === COUCH_ROW) {
      const start = seat.column % 2 === 1 ? seat.column : seat.column - 1;
      const last = items[items.length - 1];
      if (last && last.row === COUCH_ROW && last.colStart === start) {
        continue;
      }
      items.push({
        row: COUCH_ROW,
        colStart: start,
        colEnd: start + 1,
        ids: [seatId(COUCH_ROW, start), seatId(COUCH_ROW, start + 1)],
        price: COUCH_PRICE,
      });
    } else {
      items.push({ row: seat.row, colStart: seat.column, colEnd: seat.column, ids: [seat.id], price: seatPrice(seat.row) });
    }
  }
  return items;
}

export function totalPrice(seats: string[]): number {
  return itemsFromSeats(seats).reduce((sum, item) => sum + item.price, 0);
}
