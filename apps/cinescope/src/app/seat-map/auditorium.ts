/** Availability of a seat or couch as drawn on the map. Selection is added by the selection ticket. */
export type SeatState = 'available' | 'unavailable' | 'accessible';

export interface SeatCell {
  kind: 'seat';
  row: number;
  column: number;
  /** Seat identifier `R<row>C<column>`. */
  id: string;
  state: SeatState;
  /** Grid track (1-based) the seat is placed on. */
  track: number;
  span: 1;
}

export interface CouchCell {
  kind: 'couch';
  row: number;
  columnStart: number;
  columnEnd: number;
  /** A couch is never accessible. */
  state: 'available' | 'unavailable';
  track: number;
  span: 2;
}

export type AuditoriumCell = SeatCell | CouchCell;

export interface AuditoriumRow {
  row: number;
  cells: AuditoriumCell[];
}

export const ROW_COUNT = 15;
export const COLUMN_COUNT = 24;
export const LAST_ROW_WITH_ENTRANCE = 10;
export const COUCH_ROW = 15;

export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

/** Identifiers of the seats a cell occupies: one for a seat, two for a couch. */
export function cellIds(cell: AuditoriumCell): string[] {
  return cell.kind === 'seat'
    ? [cell.id]
    : [seatId(cell.row, cell.columnStart), seatId(cell.row, cell.columnEnd)];
}

/**
 * Grid track (1-based) of a seat column. Each row is a grid of 28 tracks: the left row label
 * (track 1), columns 1–4 (tracks 2–5), the left aisle (track 6), columns 5–20 (tracks 7–22),
 * the right aisle (track 23), columns 21–24 (tracks 24–27) and the right row label (track 28).
 */
export function columnTrack(column: number): number {
  if (column <= 4) {
    return column + 1;
  }
  if (column <= 20) {
    return column + 2;
  }
  return column + 3;
}

function isAccessible(row: number, column: number): boolean {
  return row === 1 && column >= 10 && column <= 15;
}

function seatsOf(row: number, occupied: ReadonlySet<string>): SeatCell[] {
  const firstColumn = row <= LAST_ROW_WITH_ENTRANCE ? 5 : 1;
  const cells: SeatCell[] = [];
  for (let column = firstColumn; column <= COLUMN_COUNT; column++) {
    const id = seatId(row, column);
    const state: SeatState = occupied.has(id)
      ? 'unavailable'
      : isAccessible(row, column)
        ? 'accessible'
        : 'available';
    cells.push({ kind: 'seat', row, column, id, state, track: columnTrack(column), span: 1 });
  }
  return cells;
}

function couchesOf(occupied: ReadonlySet<string>): CouchCell[] {
  const cells: CouchCell[] = [];
  for (let columnStart = 1; columnStart < COLUMN_COUNT; columnStart += 2) {
    const columnEnd = columnStart + 1;
    const unavailable = occupied.has(seatId(COUCH_ROW, columnStart)) || occupied.has(seatId(COUCH_ROW, columnEnd));
    cells.push({
      kind: 'couch',
      row: COUCH_ROW,
      columnStart,
      columnEnd,
      state: unavailable ? 'unavailable' : 'available',
      track: columnTrack(columnStart),
      span: 2,
    });
  }
  return cells;
}

/** The auditorium, rows 1 to 15, with each seat and couch placed on its grid track. */
export function buildAuditorium(occupiedSeats: readonly string[]): AuditoriumRow[] {
  const occupied = new Set(occupiedSeats);
  const rows: AuditoriumRow[] = [];
  for (let row = 1; row <= ROW_COUNT; row++) {
    rows.push({ row, cells: row === COUCH_ROW ? couchesOf(occupied) : seatsOf(row, occupied) });
  }
  return rows;
}
