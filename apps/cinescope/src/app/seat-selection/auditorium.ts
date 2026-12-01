export type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';
export type CouchState = Exclude<SeatState, 'accessible'>;

interface CellBase {
  key: string;
  row: number;
  /** First grid track the cell occupies (see `trackOf`). */
  track: number;
  /** CSS `grid-column` value, e.g. `7 / span 1`. */
  gridColumn: string;
}

export interface SeatCell extends CellBase {
  kind: 'seat';
  column: number;
  state: SeatState;
}

export interface CouchCell extends CellBase {
  kind: 'couch';
  start: number;
  end: number;
  state: CouchState;
}

export interface AisleCell extends CellBase {
  kind: 'aisle';
}

export type AuditoriumCell = SeatCell | CouchCell | AisleCell;

export interface AuditoriumRow {
  number: number;
  cells: AuditoriumCell[];
}

export const ROW_COUNT = 15;
export const COLUMN_COUNT = 24;
const COUCH_ROW = 15;
/** Rows 1 to 10 have no seats in columns 1 to 4; that block is the entrance. */
const ENTRANCE_LAST_ROW = 10;
const ENTRANCE_LAST_COLUMN = 4;
const ACCESSIBLE_ROW = 1;
const ACCESSIBLE_FIRST_COLUMN = 10;
const ACCESSIBLE_LAST_COLUMN = 15;

/**
 * Grid tracks of a row: 1 is the left row label, 2-5 columns 1-4, 6 the left aisle,
 * 7-22 columns 5-20, 23 the right aisle, 24-27 columns 21-24 and 28 the right row label.
 */
const LEFT_AISLE_TRACK = 6;
const RIGHT_AISLE_TRACK = 23;

/** `R<row>C<column>`, e.g. `R7C12`. */
export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

/** Seat identifiers a cell occupies: a couch contributes both of its seats. */
export function cellSeatIds(cell: SeatCell | CouchCell): string[] {
  return cell.kind === 'couch'
    ? [seatId(cell.row, cell.start), seatId(cell.row, cell.end)]
    : [seatId(cell.row, cell.column)];
}

/** Text of a selectable cell in the selected-seats panel: `12` for a seat, `3-4` for a couch. */
export function cellLabel(cell: SeatCell | CouchCell): string {
  return cell.kind === 'couch' ? `${cell.start}-${cell.end}` : `${cell.column}`;
}

export function trackOf(column: number): number {
  if (column <= ENTRANCE_LAST_COLUMN) {
    return column + 1;
  }
  if (column <= 20) {
    return column + 2;
  }
  return column + 3;
}

function isAccessible(row: number, column: number): boolean {
  return row === ACCESSIBLE_ROW && column >= ACCESSIBLE_FIRST_COLUMN && column <= ACCESSIBLE_LAST_COLUMN;
}

function seatState(
  row: number,
  column: number,
  occupied: ReadonlySet<string>,
  selected: ReadonlySet<string>,
): SeatState {
  if (occupied.has(seatId(row, column))) {
    return 'unavailable';
  }
  if (selected.has(seatId(row, column))) {
    return 'selected';
  }
  return isAccessible(row, column) ? 'accessible' : 'available';
}

function rowCells(row: number, occupied: ReadonlySet<string>, selected: ReadonlySet<string>): AuditoriumCell[] {
  const cells: AuditoriumCell[] = [];

  if (row === COUCH_ROW) {
    for (let start = 1; start < COLUMN_COUNT; start += 2) {
      const end = start + 1;
      const track = trackOf(start);
      const taken = occupied.has(seatId(row, start)) || occupied.has(seatId(row, end));
      // A couch is selected as a whole, so either of its seats tells the state.
      const chosen = selected.has(seatId(row, start));
      cells.push({
        kind: 'couch',
        key: `couch-${start}-${end}`,
        row,
        track,
        gridColumn: `${track} / span 2`,
        start,
        end,
        state: taken ? 'unavailable' : chosen ? 'selected' : 'available',
      });
    }
  } else {
    const firstColumn = row <= ENTRANCE_LAST_ROW ? ENTRANCE_LAST_COLUMN + 1 : 1;
    for (let column = firstColumn; column <= COLUMN_COUNT; column++) {
      const track = trackOf(column);
      cells.push({
        kind: 'seat',
        key: `seat-${column}`,
        row,
        track,
        gridColumn: `${track} / span 1`,
        column,
        state: seatState(row, column, occupied, selected),
      });
    }
  }

  cells.push(
    { kind: 'aisle', key: 'aisle-left', row, track: LEFT_AISLE_TRACK, gridColumn: `${LEFT_AISLE_TRACK} / span 1` },
    { kind: 'aisle', key: 'aisle-right', row, track: RIGHT_AISLE_TRACK, gridColumn: `${RIGHT_AISLE_TRACK} / span 1` },
  );

  return cells.sort((a, b) => a.track - b.track);
}

/**
 * The auditorium, rows 1 to 15 in order, given the seat identifiers that are already sold and
 * the seat identifiers selected in the current booking.
 */
export function buildAuditorium(
  occupied: ReadonlySet<string>,
  selected: ReadonlySet<string> = new Set(),
): AuditoriumRow[] {
  return Array.from({ length: ROW_COUNT }, (_, index) => ({
    number: index + 1,
    cells: rowCells(index + 1, occupied, selected),
  }));
}
