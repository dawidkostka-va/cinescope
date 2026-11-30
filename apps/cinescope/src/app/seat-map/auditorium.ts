/** State of a seat or couch as drawn on the map. */
export type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

/**
 * One horizontal element of a row, in left-to-right order.
 * - `seat`: a single seat in `column`; `columnEnd` equals `column`.
 * - `couch`: two seats in `column` and `columnEnd` (adjacent).
 * - `aisle` and `entrance`: empty space; no column.
 */
export interface Cell {
  kind: 'entrance' | 'aisle' | 'seat' | 'couch';
  column: number;
  columnEnd: number;
  state?: SeatState;
}

export interface AuditoriumRow {
  row: number;
  cells: Cell[];
}

export const ROW_COUNT = 15;
/** Rows 1 to this number have no left block (columns 1–4); the space is the entrance. */
const LAST_ENTRANCE_ROW = 10;
/** The only row made of couches. */
const COUCH_ROW = 15;

const AISLE: Cell = { kind: 'aisle', column: 0, columnEnd: 0 };
const ENTRANCE: Cell = { kind: 'entrance', column: 0, columnEnd: 0 };

/** A booking holds at most this many seats; a couch counts as two. */
export const MAX_SELECTED_SEATS = 10;

/** Seat identifier as used in `occupiedSeats`, e.g. `R7C12`. */
export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

/** Identifiers of the seats a cell covers: one for a seat, two for a couch, none for gaps. */
export function seatIdsOf(row: number, cell: Cell): string[] {
  switch (cell.kind) {
    case 'seat':
      return [seatId(row, cell.column)];
    case 'couch':
      return [seatId(row, cell.column), seatId(row, cell.columnEnd)];
    default:
      return [];
  }
}

function isAccessible(row: number, column: number): boolean {
  return row === 1 && column >= 10 && column <= 15;
}

/** Cells for columns `first`..`last` of a row; in the couch row, each pair of columns is one couch. */
function block(row: number, occupied: ReadonlySet<string>, first: number, last: number): Cell[] {
  const cells: Cell[] = [];
  if (row === COUCH_ROW) {
    for (let column = first; column <= last; column += 2) {
      const unavailable =
        occupied.has(seatId(row, column)) || occupied.has(seatId(row, column + 1));
      cells.push({
        kind: 'couch',
        column,
        columnEnd: column + 1,
        state: unavailable ? 'unavailable' : 'available',
      });
    }
    return cells;
  }
  for (let column = first; column <= last; column++) {
    let state: SeatState = 'available';
    if (occupied.has(seatId(row, column))) {
      state = 'unavailable';
    } else if (isAccessible(row, column)) {
      state = 'accessible';
    }
    cells.push({ kind: 'seat', column, columnEnd: column, state });
  }
  return cells;
}

function rowCells(row: number, occupied: ReadonlySet<string>): Cell[] {
  const leftBlock = row <= LAST_ENTRANCE_ROW ? [ENTRANCE] : block(row, occupied, 1, 4);
  return [
    ...leftBlock,
    AISLE,
    ...block(row, occupied, 5, 20),
    AISLE,
    ...block(row, occupied, 21, 24),
  ];
}

/** A cell whose seats are all selected is drawn as selected; occupied cells are never selected. */
function markSelected(row: number, cell: Cell, selectedSeats: ReadonlySet<string>): Cell {
  if (cell.state === undefined || cell.state === 'unavailable') {
    return cell;
  }
  const ids = seatIdsOf(row, cell);
  return ids.every((id) => selectedSeats.has(id)) ? { ...cell, state: 'selected' } : cell;
}

/**
 * The whole auditorium, rows 1 to 15 from the screen outwards, with the given seat identifiers
 * unavailable and the selected ones drawn as selected.
 */
export function buildAuditorium(
  occupiedSeats: readonly string[],
  selectedSeats: ReadonlySet<string> = new Set(),
): AuditoriumRow[] {
  const occupied = new Set(occupiedSeats);
  return Array.from({ length: ROW_COUNT }, (_, index) => {
    const row = index + 1;
    return {
      row,
      cells: rowCells(row, occupied).map((cell) => markSelected(row, cell, selectedSeats)),
    };
  });
}

/** A seat or couch of the selection, with its row. */
export interface SelectedItem {
  row: number;
  cell: Cell;
}

/** The seats and couches among `seatIds`, in row then column order. */
export function selectedItems(seatIds: ReadonlySet<string>): SelectedItem[] {
  return buildAuditorium([], seatIds).flatMap(({ row, cells }) =>
    cells.filter((cell) => cell.state === 'selected').map((cell) => ({ row, cell })),
  );
}

/** One `Row <r>: <seats>` line of the selected-seats panel. */
export interface SelectionLine {
  row: number;
  /** Column numbers in ascending order, a couch as `<a>-<b>`, separated by `, `. */
  seats: string;
}

export interface SelectionSummary {
  /** Number of seats selected; a couch counts as 2. */
  count: number;
  /** One line per row with a selection, rows in ascending order. */
  lines: SelectionLine[];
}

/** Summarises the cells drawn as selected in the given auditorium. */
export function summarizeSelection(rows: readonly AuditoriumRow[]): SelectionSummary {
  let count = 0;
  const lines: SelectionLine[] = [];
  for (const { row, cells } of rows) {
    const selected = cells.filter((cell) => cell.state === 'selected');
    if (selected.length === 0) {
      continue;
    }
    count += selected.reduce((total, cell) => total + seatIdsOf(row, cell).length, 0);
    const seats = selected.map((cell) =>
      cell.kind === 'couch' ? `${cell.column}-${cell.columnEnd}` : `${cell.column}`,
    );
    lines.push({ row, seats: seats.join(', ') });
  }
  return { count, lines };
}
