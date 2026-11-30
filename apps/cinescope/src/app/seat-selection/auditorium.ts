/** Number of rows in the auditorium, numbered 1 (nearest the screen) to 15. */
export const ROW_COUNT = 15;

/** Rows 1 to this one have no left block: the entrance is drawn there instead. */
const ENTRANCE_LAST_ROW = 10;
/** The row made of couches. */
export const COUCH_ROW = 15;
/** The row whose columns 10 to 15 are accessible seats. */
const ACCESSIBLE_ROW = 1;
const ACCESSIBLE_FIRST_COLUMN = 10;
const ACCESSIBLE_LAST_COLUMN = 15;

export type SeatState = 'available' | 'unavailable' | 'accessible';
export type CouchState = 'available' | 'unavailable';

export interface SeatCell {
  kind: 'seat';
  column: number;
  state: SeatState;
}

export interface CouchCell {
  kind: 'couch';
  columnStart: number;
  columnEnd: number;
  state: CouchState;
}

/** An empty gap between blocks of seats. */
export interface AisleCell {
  kind: 'aisle';
}

/** The empty space at the left of rows 1 to 10, where the entrance is. */
export interface EntranceCell {
  kind: 'entrance';
}

export type AuditoriumCell = SeatCell | CouchCell | AisleCell | EntranceCell;

export interface AuditoriumRow {
  number: number;
  /** Cells from left to right; each seat is one column wide, each couch two. */
  cells: AuditoriumCell[];
}

/** Seat identifier `R<row>C<column>`, e.g. `R7C12`. */
export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

/** Row and column of a seat identifier `R<row>C<column>`. */
export function parseSeatId(id: string): { row: number; column: number } {
  const match = /^R(\d+)C(\d+)$/.exec(id);
  return { row: Number(match?.[1]), column: Number(match?.[2]) };
}

/** Identifiers of the seats a cell occupies in row `row`: one for a seat, two for a couch. */
export function cellSeatIds(row: number, cell: SeatCell | CouchCell): string[] {
  return cell.kind === 'couch'
    ? [seatId(row, cell.columnStart), seatId(row, cell.columnEnd)]
    : [seatId(row, cell.column)];
}

/** Lays out all rows of the auditorium, with `occupiedSeats` marked as unavailable. */
export function buildAuditorium(occupiedSeats: readonly string[]): AuditoriumRow[] {
  const occupied = new Set(occupiedSeats);
  return Array.from({ length: ROW_COUNT }, (_, index) => buildRow(index + 1, occupied));
}

function buildRow(row: number, occupied: ReadonlySet<string>): AuditoriumRow {
  const left: AuditoriumCell[] =
    row <= ENTRANCE_LAST_ROW ? [{ kind: 'entrance' }] : block(row, 1, 4, occupied);

  return {
    number: row,
    cells: [
      ...left,
      { kind: 'aisle' },
      ...block(row, 5, 20, occupied),
      { kind: 'aisle' },
      ...block(row, 21, 24, occupied),
    ],
  };
}

/** The cells of columns `first` to `last`: seats, or couches over pairs of columns in row 15. */
function block(row: number, first: number, last: number, occupied: ReadonlySet<string>): AuditoriumCell[] {
  const cells: AuditoriumCell[] = [];
  if (row === COUCH_ROW) {
    for (let column = first; column <= last; column += 2) {
      const unavailable = occupied.has(seatId(row, column)) || occupied.has(seatId(row, column + 1));
      cells.push({
        kind: 'couch',
        columnStart: column,
        columnEnd: column + 1,
        state: unavailable ? 'unavailable' : 'available',
      });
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
