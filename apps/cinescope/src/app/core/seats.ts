export const ROWS = 15;
export const COUCH_ROW = 15;
export const MAX_SEATS = 10;

export interface Item {
  key: string;
  row: number;
  colStart: number;
  colEnd: number;
  ids: string[];
  price: number;
  couch: boolean;
}

export const seatId = (row: number, column: number) => `R${row}C${column}`;

export function seatPrice(row: number): number {
  if (row <= 5) return 25;
  if (row <= 10) return 32;
  return 39;
}

export function formatPrice(value: number): string {
  return `${value.toFixed(2)} PLN`;
}

export function makeItem(row: number, colStart: number): Item {
  if (row === COUCH_ROW) {
    return {
      key: seatId(row, colStart),
      row,
      colStart,
      colEnd: colStart + 1,
      ids: [seatId(row, colStart), seatId(row, colStart + 1)],
      price: 89,
      couch: true,
    };
  }
  return {
    key: seatId(row, colStart),
    row,
    colStart,
    colEnd: colStart,
    ids: [seatId(row, colStart)],
    price: seatPrice(row),
    couch: false,
  };
}

export function itemsFromIds(ids: string[]): Item[] {
  const byKey = new Map<string, Item>();
  for (const id of ids) {
    const match = /^R(\d+)C(\d+)$/.exec(id);
    if (!match) continue;
    const row = Number(match[1]);
    const column = Number(match[2]);
    const start = row === COUCH_ROW ? column - ((column - 1) % 2) : column;
    const item = makeItem(row, start);
    byKey.set(item.key, item);
  }
  return [...byKey.values()].sort((a, b) => a.row - b.row || a.colStart - b.colStart);
}
