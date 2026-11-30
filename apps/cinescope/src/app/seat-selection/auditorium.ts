// Auditorium geometry and seat states (spec sections 5.1 and 5.3).

export const ROW_COUNT = 15;
export const COLUMN_COUNT = 24;
/** Rows 1 to 10 have no seats in columns 1–4 (the entrance). */
const ENTRANCE_LAST_ROW = 10;
const COUCH_ROW = 15;
const ACCESSIBLE_ROW = 1;
const ACCESSIBLE_FIRST_COLUMN = 10;
const ACCESSIBLE_LAST_COLUMN = 15;

export type SeatState = 'available' | 'unavailable' | 'accessible';

/** A single seat, or a couch covering two adjacent columns of row 15. */
export interface SeatUnit {
  row: number;
  columnStart: number;
  columnEnd: number;
  couch: boolean;
  state: SeatState;
  /** Seat identifiers the unit occupies: one for a seat, two for a couch. */
  identifiers: string[];
  /** CSS `grid-column` value placing the unit on the row grid. */
  gridColumn: string;
}

export interface AuditoriumRow {
  number: number;
  units: SeatUnit[];
}

/** Seat identifier `R<row>C<column>` (spec section 2.1). */
export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

/**
 * Grid track of a seat column. The row grid has, from left to right: a row label (track 1),
 * columns 1–4 (tracks 2–5), an aisle (track 6), columns 5–20 (tracks 7–22), an aisle
 * (track 23), columns 21–24 (tracks 24–27) and a row label (track 28).
 */
function gridTrack(column: number): number {
  if (column <= 4) {
    return column + 1;
  }
  if (column <= 20) {
    return column + 2;
  }
  return column + 3;
}

function buildUnit(
  row: number,
  columnStart: number,
  columnEnd: number,
  couch: boolean,
  occupied: ReadonlySet<string>,
): SeatUnit {
  const identifiers = couch
    ? [seatId(row, columnStart), seatId(row, columnEnd)]
    : [seatId(row, columnStart)];
  let state: SeatState;
  if (identifiers.some((id) => occupied.has(id))) {
    state = 'unavailable';
  } else if (
    !couch &&
    row === ACCESSIBLE_ROW &&
    columnStart >= ACCESSIBLE_FIRST_COLUMN &&
    columnStart <= ACCESSIBLE_LAST_COLUMN
  ) {
    state = 'accessible';
  } else {
    state = 'available';
  }
  return {
    row,
    columnStart,
    columnEnd,
    couch,
    state,
    identifiers,
    gridColumn: `${gridTrack(columnStart)} / ${gridTrack(columnEnd) + 1}`,
  };
}

/** The 15 rows of the auditorium, row 1 first, with their seats and couches. */
export function buildAuditorium(occupiedSeats: readonly string[]): AuditoriumRow[] {
  const occupied = new Set(occupiedSeats);
  return Array.from({ length: ROW_COUNT }, (_, index) => {
    const row = index + 1;
    const units: SeatUnit[] = [];
    if (row === COUCH_ROW) {
      for (let column = 1; column <= COLUMN_COUNT; column += 2) {
        units.push(buildUnit(row, column, column + 1, true, occupied));
      }
    } else {
      const firstColumn = row <= ENTRANCE_LAST_ROW ? 5 : 1;
      for (let column = firstColumn; column <= COLUMN_COUNT; column++) {
        units.push(buildUnit(row, column, column, false, occupied));
      }
    }
    return { number: row, units };
  });
}
