export type SeatState = 'available' | 'unavailable' | 'accessible';

export type AuditoriumCell =
  | { kind: 'entrance' }
  | { kind: 'aisle' }
  | { kind: 'seat'; column: number; state: SeatState }
  | { kind: 'couch'; start: number; end: number; state: SeatState };

export interface AuditoriumRow {
  row: number;
  cells: AuditoriumCell[];
}

const ROW_COUNT = 15;
const COUCH_ROW = 15;
/** Rows 1 to 10 have no left block; its space is the entrance. */
const ENTRANCE_LAST_ROW = 10;
const ACCESSIBLE_ROW = 1;
const ACCESSIBLE_FIRST_COLUMN = 10;
const ACCESSIBLE_LAST_COLUMN = 15;

/** Seat identifier as stored in `Screening.occupiedSeats`, e.g. `R7C12`. */
export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

/**
 * Builds the auditorium: 15 rows split into three blocks (columns 1-4, 5-20, 21-24) by two aisles.
 * Row 15 is made of couches; rows 1-10 have an entrance instead of the left block.
 */
export function buildAuditorium(occupiedSeats: readonly string[]): AuditoriumRow[] {
  const occupied = new Set(occupiedSeats);
  const rows: AuditoriumRow[] = [];
  for (let row = 1; row <= ROW_COUNT; row++) {
    const cells: AuditoriumCell[] = [];
    if (row <= ENTRANCE_LAST_ROW) {
      cells.push({ kind: 'entrance' });
    } else {
      cells.push(...block(row, 1, 4, occupied));
    }
    cells.push({ kind: 'aisle' });
    cells.push(...block(row, 5, 20, occupied));
    cells.push({ kind: 'aisle' });
    cells.push(...block(row, 21, 24, occupied));
    rows.push({ row, cells });
  }
  return rows;
}

function block(row: number, first: number, last: number, occupied: ReadonlySet<string>): AuditoriumCell[] {
  const cells: AuditoriumCell[] = [];
  if (row === COUCH_ROW) {
    for (let start = first; start <= last; start += 2) {
      const end = start + 1;
      const taken = occupied.has(seatId(row, start)) || occupied.has(seatId(row, end));
      cells.push({ kind: 'couch', start, end, state: taken ? 'unavailable' : 'available' });
    }
    return cells;
  }
  for (let column = first; column <= last; column++) {
    cells.push({ kind: 'seat', column, state: seatState(row, column, occupied) });
  }
  return cells;
}

function seatState(row: number, column: number, occupied: ReadonlySet<string>): SeatState {
  if (occupied.has(seatId(row, column))) {
    return 'unavailable';
  }
  const accessible =
    row === ACCESSIBLE_ROW && column >= ACCESSIBLE_FIRST_COLUMN && column <= ACCESSIBLE_LAST_COLUMN;
  return accessible ? 'accessible' : 'available';
}
