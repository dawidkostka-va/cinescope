export type SeatState = 'available' | 'unavailable' | 'accessible';
export type CouchState = 'available' | 'unavailable';

export interface SeatCell {
  row: number;
  column: number;
  state: SeatState;
  /** Grid column the seat occupies in its row (see `trackOfColumn`). */
  track: number;
}

export interface CouchCell {
  row: number;
  columnStart: number;
  columnEnd: number;
  state: CouchState;
  /** Grid column the couch starts at; it spans two tracks. */
  track: number;
}

export interface AuditoriumRow {
  number: number;
  seats: SeatCell[];
  couches: CouchCell[];
}

export const ROW_COUNT = 15;
export const COLUMN_COUNT = 24;

export const COUCH_ROW = 15;
/** Rows 1 to 10 have no seats in columns 1 to 4: that block is the entrance. */
const ENTRANCE_LAST_ROW = 10;
const ENTRANCE_LAST_COLUMN = 4;

/**
 * Grid tracks of a row: 1 left row label, 2–5 columns 1–4, 6 aisle, 7–22 columns 5–20,
 * 23 aisle, 24–27 columns 21–24, 28 right row label.
 */
export const LEFT_LABEL_TRACK = 1;
export const RIGHT_LABEL_TRACK = 28;
export const LEFT_AISLE_TRACK = 6;
export const RIGHT_AISLE_TRACK = 23;

/** Grid track of a seat column; the same track is used in every row, so columns line up. */
export function trackOfColumn(column: number): number {
  if (column <= 4) {
    return column + 1;
  }
  if (column <= 20) {
    return column + 2;
  }
  return column + 3;
}

export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

function isAccessible(row: number, column: number): boolean {
  return row === 1 && column >= 10 && column <= 15;
}

function seatsOfRow(row: number, occupiedSeats: ReadonlySet<string>): SeatCell[] {
  const seats: SeatCell[] = [];
  for (let column = 1; column <= COLUMN_COUNT; column++) {
    if (row <= ENTRANCE_LAST_ROW && column <= ENTRANCE_LAST_COLUMN) {
      continue;
    }
    let state: SeatState = 'available';
    if (occupiedSeats.has(seatId(row, column))) {
      state = 'unavailable';
    } else if (isAccessible(row, column)) {
      state = 'accessible';
    }
    seats.push({ row, column, state, track: trackOfColumn(column) });
  }
  return seats;
}

function couchesOfRow(row: number, occupiedSeats: ReadonlySet<string>): CouchCell[] {
  const couches: CouchCell[] = [];
  for (let columnStart = 1; columnStart < COLUMN_COUNT; columnStart += 2) {
    const columnEnd = columnStart + 1;
    const occupied =
      occupiedSeats.has(seatId(row, columnStart)) || occupiedSeats.has(seatId(row, columnEnd));
    couches.push({
      row,
      columnStart,
      columnEnd,
      state: occupied ? 'unavailable' : 'available',
      track: trackOfColumn(columnStart),
    });
  }
  return couches;
}

/** The auditorium: 15 rows, row 1 nearest the screen. Row 15 is made of couches. */
export function buildAuditorium(occupiedSeats: ReadonlySet<string>): AuditoriumRow[] {
  return Array.from({ length: ROW_COUNT }, (_, index) => {
    const row = index + 1;
    return row === COUCH_ROW
      ? { number: row, seats: [], couches: couchesOfRow(row, occupiedSeats) }
      : { number: row, seats: seatsOfRow(row, occupiedSeats), couches: [] };
  });
}
