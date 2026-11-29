/** Seat states that the auditorium can show before selection is added. */
export type SeatState = 'available' | 'unavailable' | 'accessible';

export interface SeatCell {
  kind: 'seat';
  row: number;
  column: number;
  gridColumn: string;
  state: SeatState;
}

export interface CouchCell {
  kind: 'couch';
  row: number;
  startColumn: number;
  endColumn: number;
  gridColumn: string;
  state: 'available' | 'unavailable';
}

export interface AisleCell {
  kind: 'aisle';
  row: number;
  gridColumn: string;
}

export type AuditoriumCell = SeatCell | CouchCell | AisleCell;

export interface AuditoriumRow {
  row: number;
  cells: AuditoriumCell[];
}

const ROW_COUNT = 15;
const COUCH_ROW = 15;
const ENTRANCE_LAST_ROW = 10;
const ACCESSIBLE_ROW = 1;
const ACCESSIBLE_FIRST_COLUMN = 10;
const ACCESSIBLE_LAST_COLUMN = 15;

/** Column blocks separated by the two aisles. Block 1 is the entrance in rows 1–10. */
const BLOCKS: readonly [first: number, last: number][] = [
  [1, 4],
  [5, 20],
  [21, 24],
];

/*
 * Grid tracks of a row: track 1 is the left row label, tracks 2–5 are columns 1–4, track 6 is
 * the first aisle (two seats wide), tracks 7–22 are columns 5–20, track 23 is the second aisle,
 * tracks 24–27 are columns 21–24 and track 28 is the right row label. The row CSS must match.
 */
const AISLE_TRACKS = [6, 23] as const;

function trackOf(column: number): number {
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

/** Builds every row of the auditorium, with each seat, couch and aisle in its grid position. */
export function buildAuditorium(occupied: ReadonlySet<string>): AuditoriumRow[] {
  return Array.from({ length: ROW_COUNT }, (_, index) => buildRow(index + 1, occupied));
}

function buildRow(row: number, occupied: ReadonlySet<string>): AuditoriumRow {
  const cells: AuditoriumCell[] = [];

  BLOCKS.forEach(([first, last], block) => {
    if (block > 0) {
      const aisleTrack = AISLE_TRACKS[block - 1];
      cells.push({ kind: 'aisle', row, gridColumn: String(aisleTrack) });
    }
    if (block === 0 && row <= ENTRANCE_LAST_ROW) {
      return;
    }
    if (row === COUCH_ROW) {
      for (let column = first; column <= last; column += 2) {
        cells.push(buildCouch(row, column, occupied));
      }
    } else {
      for (let column = first; column <= last; column++) {
        cells.push(buildSeat(row, column, occupied));
      }
    }
  });

  return { row, cells };
}

function buildSeat(row: number, column: number, occupied: ReadonlySet<string>): SeatCell {
  return {
    kind: 'seat',
    row,
    column,
    gridColumn: String(trackOf(column)),
    state: seatState(row, column, occupied),
  };
}

function buildCouch(row: number, startColumn: number, occupied: ReadonlySet<string>): CouchCell {
  const endColumn = startColumn + 1;
  const isOccupied = occupied.has(seatId(row, startColumn)) || occupied.has(seatId(row, endColumn));
  return {
    kind: 'couch',
    row,
    startColumn,
    endColumn,
    gridColumn: `${trackOf(startColumn)} / span 2`,
    state: isOccupied ? 'unavailable' : 'available',
  };
}

function seatState(row: number, column: number, occupied: ReadonlySet<string>): SeatState {
  if (occupied.has(seatId(row, column))) {
    return 'unavailable';
  }
  const isAccessible =
    row === ACCESSIBLE_ROW && column >= ACCESSIBLE_FIRST_COLUMN && column <= ACCESSIBLE_LAST_COLUMN;
  return isAccessible ? 'accessible' : 'available';
}
