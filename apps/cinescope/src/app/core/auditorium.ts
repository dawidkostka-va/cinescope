/** Auditorium geometry (spec 5.1) and seat identifiers (spec 2.1). */

export const ROW_COUNT = 15;
export const COLUMN_COUNT = 24;
/** Row 15 is made of couches only. */
export const COUCH_ROW = 15;
/** Rows 1 to this one have no left block: the space is the entrance. */
export const ENTRANCE_LAST_ROW = 10;
/** Column blocks separated by the two aisles. */
const BLOCKS: readonly [number, number][] = [
  [1, 4],
  [5, 20],
  [21, 24],
];

export interface SeatItem {
  kind: 'seat';
  row: number;
  column: number;
}

export interface CouchItem {
  kind: 'couch';
  row: number;
  columnStart: number;
  columnEnd: number;
}

export interface AisleItem {
  kind: 'aisle';
  row: number;
}

export interface EntranceItem {
  kind: 'entrance';
}

export type AuditoriumItem = SeatItem | CouchItem | AisleItem | EntranceItem;

export interface AuditoriumRow {
  row: number;
  items: AuditoriumItem[];
}

export type SeatState = 'available' | 'accessible' | 'selected' | 'unavailable';

const NONE: ReadonlySet<string> = new Set();

/** The seat identifier `R<row>C<column>`. */
export function seatIdentifier(row: number, column: number): string {
  return `R${row}C${column}`;
}

/** Row 1, columns 10 to 15. */
export function isAccessible(row: number, column: number): boolean {
  return row === 1 && column >= 10 && column <= 15;
}

/** The left-to-right items of one row, aisles and entrance included. */
function rowItems(row: number): AuditoriumItem[] {
  const items: AuditoriumItem[] = [];
  BLOCKS.forEach(([first, last], blockIndex) => {
    if (blockIndex > 0) {
      items.push({ kind: 'aisle', row });
    }
    if (blockIndex === 0 && row <= ENTRANCE_LAST_ROW) {
      items.push({ kind: 'entrance' });
      return;
    }
    if (row === COUCH_ROW) {
      for (let column = first; column <= last; column += 2) {
        items.push({ kind: 'couch', row, columnStart: column, columnEnd: column + 1 });
      }
    } else {
      for (let column = first; column <= last; column += 1) {
        items.push({ kind: 'seat', row, column });
      }
    }
  });
  return items;
}

/** The 15 rows of the auditorium, row 1 (nearest the screen) first. */
export const AUDITORIUM_ROWS: readonly AuditoriumRow[] = Array.from(
  { length: ROW_COUNT },
  (_, index) => ({ row: index + 1, items: rowItems(index + 1) }),
);

/**
 * State of a single seat given the identifiers already sold and the identifiers selected by
 * the customer. Sold wins over selected; a selected seat is never reported as accessible.
 */
export function seatState(
  row: number,
  column: number,
  occupied: ReadonlySet<string>,
  selected: ReadonlySet<string> = NONE,
): SeatState {
  const identifier = seatIdentifier(row, column);
  if (occupied.has(identifier)) {
    return 'unavailable';
  }
  if (selected.has(identifier)) {
    return 'selected';
  }
  return isAccessible(row, column) ? 'accessible' : 'available';
}

/**
 * A couch is unavailable when either of its two identifiers is sold. It is selected only as a
 * whole, so it is selected when its first identifier is selected.
 */
export function couchState(
  row: number,
  columnStart: number,
  columnEnd: number,
  occupied: ReadonlySet<string>,
  selected: ReadonlySet<string> = NONE,
): 'available' | 'selected' | 'unavailable' {
  const sold =
    occupied.has(seatIdentifier(row, columnStart)) || occupied.has(seatIdentifier(row, columnEnd));
  if (sold) {
    return 'unavailable';
  }
  return selected.has(seatIdentifier(row, columnStart)) ? 'selected' : 'available';
}
