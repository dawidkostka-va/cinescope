export const MAX_SEATS = 10;
export const ROW_COUNT = 15;
export const COUCH_ROW = 15;

export type CellKind = 'seat' | 'couch' | 'aisle' | 'entrance';

export interface Cell {
  kind: CellKind;
  row: number;
  start: number;
  end: number;
  accessible: boolean;
  ids: string[];
}

export interface RowModel {
  number: number;
  cells: Cell[];
}

export interface BookedItem {
  row: number;
  columnStart: number;
  columnEnd: number;
  couch: boolean;
  ids: string[];
  price: number;
}

export const seatId = (row: number, column: number) => `R${row}C${column}`;

function seatCell(row: number, column: number): Cell {
  return {
    kind: 'seat',
    row,
    start: column,
    end: column,
    accessible: row === 1 && column >= 10 && column <= 15,
    ids: [seatId(row, column)],
  };
}

function couchCell(row: number, start: number): Cell {
  return { kind: 'couch', row, start, end: start + 1, accessible: false, ids: [seatId(row, start), seatId(row, start + 1)] };
}

function gap(kind: 'aisle' | 'entrance', row: number): Cell {
  return { kind, row, start: 0, end: 0, accessible: false, ids: [] };
}

function block(row: number, from: number, to: number): Cell[] {
  const cells: Cell[] = [];
  if (row === COUCH_ROW) {
    for (let column = from; column <= to; column += 2) {
      cells.push(couchCell(row, column));
    }
  } else {
    for (let column = from; column <= to; column++) {
      cells.push(seatCell(row, column));
    }
  }
  return cells;
}

export function buildRows(): RowModel[] {
  const rows: RowModel[] = [];
  for (let row = 1; row <= ROW_COUNT; row++) {
    rows.push({
      number: row,
      cells: [
        ...(row <= 10 ? [gap('entrance', row)] : block(row, 1, 4)),
        gap('aisle', row),
        ...block(row, 5, 20),
        gap('aisle', row),
        ...block(row, 21, 24),
      ],
    });
  }
  return rows;
}

export function priceOfRow(row: number, couch: boolean): number {
  if (couch) {
    return 89;
  }
  if (row <= 5) {
    return 25;
  }
  return row <= 10 ? 32 : 39;
}

export function formatAmount(amount: number): string {
  return amount.toFixed(2);
}

export function formatPrice(amount: number): string {
  return `${formatAmount(amount)} PLN`;
}

function parseSeatId(id: string): { row: number; column: number } | null {
  const match = /^R(\d+)C(\d+)$/.exec(id);
  return match ? { row: Number(match[1]), column: Number(match[2]) } : null;
}

export function toItems(seatIds: string[]): BookedItem[] {
  const items = new Map<string, BookedItem>();
  for (const id of seatIds) {
    const parsed = parseSeatId(id);
    if (!parsed) {
      continue;
    }
    const { row, column } = parsed;
    if (row === COUCH_ROW) {
      const start = column % 2 === 1 ? column : column - 1;
      items.set(seatId(row, start), {
        row,
        columnStart: start,
        columnEnd: start + 1,
        couch: true,
        ids: [seatId(row, start), seatId(row, start + 1)],
        price: priceOfRow(row, true),
      });
    } else {
      items.set(id, { row, columnStart: column, columnEnd: column, couch: false, ids: [id], price: priceOfRow(row, false) });
    }
  }
  return [...items.values()].sort((a, b) => a.row - b.row || a.columnStart - b.columnStart);
}

export function totalOf(items: BookedItem[]): number {
  return items.reduce((sum, item) => sum + item.price, 0);
}

export function describeSelection(items: BookedItem[]): { row: number; text: string }[] {
  const byRow = new Map<number, string[]>();
  for (const item of items) {
    const label = item.couch ? `${item.columnStart}-${item.columnEnd}` : String(item.columnStart);
    byRow.set(item.row, [...(byRow.get(item.row) ?? []), label]);
  }
  return [...byRow.entries()].map(([row, labels]) => ({ row, text: `Row ${row}: ${labels.join(', ')}` }));
}
