/** Seat states as reported in `data-state`. */
export type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

export interface SeatView {
  row: number;
  column: number;
  state: SeatState;
  /** CSS `grid-column` value placing the seat on its row's grid. */
  gridColumn: string;
}

export interface CouchView {
  row: number;
  start: number;
  end: number;
  state: SeatState;
  gridColumn: string;
}

export interface RowView {
  number: number;
  seats: SeatView[];
  couches: CouchView[];
}

const ROW_COUNT = 15;
const COLUMN_COUNT = 24;
/** Rows 1 to 10 have no seats in columns 1 to 4 (the entrance). */
const LAST_ENTRANCE_ROW = 10;

/** Seat identifier, e.g. `R7C12`. */
export const seatId = (row: number, column: number): string => `R${row}C${column}`;

/**
 * Grid track of a seat column. The row grid has 30 tracks: 1 is the left row label,
 * 2–5 are columns 1–4, 6–7 are the left aisle, 8–23 are columns 5–20, 24–25 are the right
 * aisle, 26–29 are columns 21–24 and 30 is the right row label.
 */
export function trackOf(column: number): number {
  if (column <= 4) {
    return column + 1;
  }
  if (column <= 20) {
    return column + 3;
  }
  return column + 5;
}

/**
 * State of a seat or couch covering the identifiers `ids`: unavailable when any of them is
 * occupied, selected when any of them is selected, otherwise accessible or available.
 */
function stateOf(
  ids: string[],
  accessible: boolean,
  occupied: ReadonlySet<string>,
  selected: ReadonlySet<string>,
): SeatState {
  if (ids.some((id) => occupied.has(id))) {
    return 'unavailable';
  }
  if (ids.some((id) => selected.has(id))) {
    return 'selected';
  }
  return accessible ? 'accessible' : 'available';
}

/** Builds the 15 rows of the auditorium from the occupied and the selected seat identifiers. */
export function buildAuditorium(
  occupied: ReadonlySet<string>,
  selected: ReadonlySet<string>,
): RowView[] {
  return Array.from({ length: ROW_COUNT }, (_, index) => {
    const row = index + 1;
    const couches: CouchView[] = [];
    const seats: SeatView[] = [];

    if (row === ROW_COUNT) {
      for (let start = 1; start < COLUMN_COUNT; start += 2) {
        const end = start + 1;
        couches.push({
          row,
          start,
          end,
          state: stateOf([seatId(row, start), seatId(row, end)], false, occupied, selected),
          gridColumn: `${trackOf(start)} / ${trackOf(end) + 1}`,
        });
      }
    } else {
      const firstColumn = row <= LAST_ENTRANCE_ROW ? 5 : 1;
      for (let column = firstColumn; column <= COLUMN_COUNT; column++) {
        const accessible = row === 1 && column >= 10 && column <= 15;
        seats.push({
          row,
          column,
          state: stateOf([seatId(row, column)], accessible, occupied, selected),
          gridColumn: `${trackOf(column)} / ${trackOf(column) + 1}`,
        });
      }
    }

    return { number: row, seats, couches };
  });
}
