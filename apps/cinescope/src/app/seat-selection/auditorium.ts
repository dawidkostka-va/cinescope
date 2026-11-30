export const ROW_COUNT = 15;
export const COLUMN_COUNT = 24;

/** Rows 1 to 10 have no left block (columns 1–4): the space is the entrance. */
const ENTRANCE_LAST_ROW = 10;
/** Row 15 is made of couches, two columns each. */
export const COUCH_ROW = 15;
/** The aisles start at columns 5 and 21, so they sit between columns 4|5 and 20|21. */
const AISLE_START_COLUMNS = [5, 21];
const ACCESSIBLE_ROW = 1;
const ACCESSIBLE_FIRST_COLUMN = 10;
const ACCESSIBLE_LAST_COLUMN = 15;

export type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';
export type CouchState = Exclude<SeatState, 'accessible'>;

export interface EntranceItem {
  kind: 'entrance';
}

export interface AisleItem {
  kind: 'aisle';
  row: number;
}

export interface SeatItem {
  kind: 'seat';
  row: number;
  column: number;
  state: SeatState;
}

export interface CouchItem {
  kind: 'couch';
  row: number;
  columnStart: number;
  columnEnd: number;
  state: CouchState;
}

export type AuditoriumItem = EntranceItem | AisleItem | SeatItem | CouchItem;

export interface AuditoriumRow {
  number: number;
  items: AuditoriumItem[];
}

/** Seat identifier as used by the backend, e.g. `R7C12`. */
export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

/** Parses a seat identifier such as `R7C12`; returns null when it is not one. */
export function parseSeatId(id: string): { row: number; column: number } | null {
  const match = /^R(\d+)C(\d+)$/.exec(id);
  return match ? { row: Number(match[1]), column: Number(match[2]) } : null;
}

/**
 * Builds the 15 rows of the auditorium from left to right. `occupiedSeats` are the seats
 * already sold; `selectedSeats` are the identifiers chosen in this booking (a couch is
 * selected when both of its identifiers are).
 */
export function buildAuditorium(
  occupiedSeats: readonly string[],
  selectedSeats: ReadonlySet<string> = new Set<string>(),
): AuditoriumRow[] {
  const occupied = new Set(occupiedSeats);
  const rows: AuditoriumRow[] = [];

  for (let row = 1; row <= ROW_COUNT; row++) {
    const items: AuditoriumItem[] = [];
    const firstColumn = row <= ENTRANCE_LAST_ROW ? 5 : 1;
    if (firstColumn > 1) {
      items.push({ kind: 'entrance' });
    }

    for (let column = firstColumn; column <= COLUMN_COUNT; ) {
      if (AISLE_START_COLUMNS.includes(column)) {
        items.push({ kind: 'aisle', row });
      }
      if (row === COUCH_ROW) {
        items.push({
          kind: 'couch',
          row,
          columnStart: column,
          columnEnd: column + 1,
          state: couchState(row, column, occupied, selectedSeats),
        });
        column += 2;
      } else {
        items.push({ kind: 'seat', row, column, state: seatState(row, column, occupied, selectedSeats) });
        column += 1;
      }
    }

    rows.push({ number: row, items });
  }

  return rows;
}

function seatState(
  row: number,
  column: number,
  occupied: ReadonlySet<string>,
  selected: ReadonlySet<string>,
): SeatState {
  const id = seatId(row, column);
  if (occupied.has(id)) {
    return 'unavailable';
  }
  if (selected.has(id)) {
    return 'selected';
  }
  if (row === ACCESSIBLE_ROW && column >= ACCESSIBLE_FIRST_COLUMN && column <= ACCESSIBLE_LAST_COLUMN) {
    return 'accessible';
  }
  return 'available';
}

function couchState(
  row: number,
  column: number,
  occupied: ReadonlySet<string>,
  selected: ReadonlySet<string>,
): CouchState {
  const ids = [seatId(row, column), seatId(row, column + 1)];
  if (ids.some((id) => occupied.has(id))) {
    return 'unavailable';
  }
  if (ids.every((id) => selected.has(id))) {
    return 'selected';
  }
  return 'available';
}
