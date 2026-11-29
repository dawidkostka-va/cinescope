export const ROW_COUNT = 15;
export const COUCH_ROW = 15;
export const MAX_SEATS = 10;

export interface SeatItem {
  kind: 'seat' | 'couch';
  row: number;
  columnStart: number;
  columnEnd: number;
  ids: string[];
  price: number;
}

export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

export function priceFor(row: number, couch: boolean): number {
  if (couch) {
    return 89;
  }
  if (row <= 5) {
    return 25;
  }
  if (row <= 10) {
    return 32;
  }
  return 39;
}

export function formatPrice(value: number): string {
  return value.toFixed(2);
}

export function makeItem(row: number, columnStart: number): SeatItem {
  const couch = row === COUCH_ROW;
  const columnEnd = couch ? columnStart + 1 : columnStart;
  const ids = couch
    ? [seatId(row, columnStart), seatId(row, columnEnd)]
    : [seatId(row, columnStart)];
  return {
    kind: couch ? 'couch' : 'seat',
    row,
    columnStart,
    columnEnd,
    ids,
    price: priceFor(row, couch),
  };
}

export function itemsFromSeatIds(ids: readonly string[]): SeatItem[] {
  const items: SeatItem[] = [];
  for (const id of ids) {
    const match = /^R(\d+)C(\d+)$/.exec(id);
    if (!match) {
      continue;
    }
    const row = Number(match[1]);
    const column = Number(match[2]);
    if (row === COUCH_ROW && column % 2 === 0) {
      continue;
    }
    items.push(makeItem(row, column));
  }
  return items.sort((a, b) => a.row - b.row || a.columnStart - b.columnStart);
}

export function describeItem(item: SeatItem): string {
  return item.kind === 'couch' ? `${item.columnStart}-${item.columnEnd}` : String(item.columnStart);
}
