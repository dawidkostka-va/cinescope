export const ROW_COUNT = 15;
export const COLUMN_COUNT = 24;

/** Rows 1 to 10 have no seats in columns 1 to 4; that space is the entrance. */
const ENTRANCE_LAST_ROW = 10;
const FIRST_COLUMN_AFTER_ENTRANCE = 5;
const COUCH_ROW = 15;
const ACCESSIBLE_ROW = 1;
const ACCESSIBLE_FIRST_COLUMN = 10;
const ACCESSIBLE_LAST_COLUMN = 15;
/** An aisle is drawn immediately before these columns, in every row. */
const AISLE_BEFORE_COLUMNS = [5, 21];

export type SeatState = 'available' | 'unavailable' | 'accessible';

export interface AuditoriumCell {
  kind: 'seat' | 'couch' | 'aisle' | 'entrance';
  row: number;
  /** Seat only: its column. */
  column?: number;
  /** Couch only: its first and last column. */
  columnStart?: number;
  columnEnd?: number;
  /** Seat and couch only. */
  state?: SeatState;
}

export interface AuditoriumRow {
  number: number;
  cells: AuditoriumCell[];
}

/** Identifier of a seat as used in `occupiedSeats`, e.g. `R7C12`. */
export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

/** Columns a seat or couch covers: its column, or both columns of a couch. */
function cellColumns(cell: AuditoriumCell): number[] {
  if (cell.kind === 'couch') {
    return [cell.columnStart, cell.columnEnd].filter(
      (column): column is number => column !== undefined,
    );
  }
  return cell.column === undefined ? [] : [cell.column];
}

/** Identifiers a seat or couch occupies; a couch contributes both of its seats. */
export function cellSeatIds(cell: AuditoriumCell): string[] {
  return cellColumns(cell).map((column) => seatId(cell.row, column));
}

/** A seat or couch is selected when all of its seat identifiers are selected. */
export function isCellSelected(cell: AuditoriumCell, selected: ReadonlySet<string>): boolean {
  return (
    (cell.kind === 'seat' || cell.kind === 'couch') &&
    cellSeatIds(cell).every((id) => selected.has(id))
  );
}

/** How a seat or couch is written in the selected-seats panel: `7` or `1-2`. */
export function cellLabel(cell: AuditoriumCell): string {
  return cell.kind === 'couch' ? `${cell.columnStart}-${cell.columnEnd}` : `${cell.column}`;
}

/** Lays out the auditorium from top (row 1, next to the screen) to bottom (row 15). */
export function buildAuditorium(occupiedSeats: string[]): AuditoriumRow[] {
  const occupied = new Set(occupiedSeats);
  return Array.from({ length: ROW_COUNT }, (_, index) => buildRow(index + 1, occupied));
}

function buildRow(row: number, occupied: Set<string>): AuditoriumRow {
  const cells: AuditoriumCell[] = [];
  const hasEntrance = row <= ENTRANCE_LAST_ROW;
  if (hasEntrance) {
    cells.push({ kind: 'entrance', row });
  }

  let column = hasEntrance ? FIRST_COLUMN_AFTER_ENTRANCE : 1;
  while (column <= COLUMN_COUNT) {
    if (AISLE_BEFORE_COLUMNS.includes(column)) {
      cells.push({ kind: 'aisle', row });
    }
    if (row === COUCH_ROW) {
      cells.push({
        kind: 'couch',
        row,
        columnStart: column,
        columnEnd: column + 1,
        state: couchState(row, column, occupied),
      });
      column += 2;
    } else {
      cells.push({ kind: 'seat', row, column, state: seatState(row, column, occupied) });
      column += 1;
    }
  }

  return { number: row, cells };
}

function seatState(row: number, column: number, occupied: Set<string>): SeatState {
  if (occupied.has(seatId(row, column))) {
    return 'unavailable';
  }
  const isAccessible =
    row === ACCESSIBLE_ROW &&
    column >= ACCESSIBLE_FIRST_COLUMN &&
    column <= ACCESSIBLE_LAST_COLUMN;
  return isAccessible ? 'accessible' : 'available';
}

/** A couch is unavailable when either of its two seats is occupied. */
function couchState(row: number, columnStart: number, occupied: Set<string>): SeatState {
  const taken =
    occupied.has(seatId(row, columnStart)) || occupied.has(seatId(row, columnStart + 1));
  return taken ? 'unavailable' : 'available';
}
