import { BookedItem, bookedItemId } from '../booking/booking';
import { AuditoriumCell, AuditoriumRow, seatId } from './auditorium';

/** Maximum number of seats in one booking. A couch counts as two. */
export const MAX_SEATS = 10;

/** A seat or a couch as it appears in the auditorium. */
export type SelectableCell = Extract<AuditoriumCell, { kind: 'seat' | 'couch' }>;

/** A selected seat or couch together with the row it is in. */
export interface SelectedChoice {
  row: number;
  cell: SelectableCell;
}

/** The selection, keyed by `selectionKey`. */
export type Selection = ReadonlyMap<string, SelectedChoice>;

export interface SelectedRowLine {
  row: number;
  seats: string;
}

export interface SelectionSummary {
  count: number;
  rows: SelectedRowLine[];
}

/** Identifies a seat or couch: the seat id of its first column, e.g. `R7C11` or `R15C1` for couch 1-2. */
export function selectionKey(row: number, cell: SelectableCell): string {
  return seatId(row, cell.kind === 'seat' ? cell.column : cell.start);
}

/** Number of seats a selectable element takes in a booking. */
export function seatWeight(cell: SelectableCell): number {
  return cell.kind === 'couch' ? 2 : 1;
}

export function seatCount(selection: Selection): number {
  let count = 0;
  for (const { cell } of selection.values()) {
    count += seatWeight(cell);
  }
  return count;
}

/** Describes the selection for the selected-seats panel: rows ascending, columns ascending. */
export function summarizeSelection(selection: Selection): SelectionSummary {
  const choices = [...selection.values()].sort((a, b) => {
    if (a.row !== b.row) {
      return a.row - b.row;
    }
    return firstColumn(a.cell) - firstColumn(b.cell);
  });
  const rows: SelectedRowLine[] = [];
  for (const { row, cell } of choices) {
    const label = cell.kind === 'couch' ? `${cell.start}-${cell.end}` : `${cell.column}`;
    const last = rows.at(-1);
    if (last && last.row === row) {
      last.seats = `${last.seats}, ${label}`;
    } else {
      rows.push({ row, seats: label });
    }
  }
  return { count: seatCount(selection), rows };
}

/** The booking item for a selected seat or couch. */
export function toBookedItem({ row, cell }: SelectedChoice): BookedItem {
  return cell.kind === 'couch'
    ? { kind: 'couch', row, start: cell.start, end: cell.end }
    : { kind: 'seat', row, column: cell.column };
}

/**
 * Rebuilds the selection from stored booking items. Items that are no longer available in
 * the auditorium are dropped.
 */
export function selectionFromItems(items: readonly BookedItem[], rows: readonly AuditoriumRow[]): Selection {
  const wanted = new Set(items.map(bookedItemId));
  const selection = new Map<string, SelectedChoice>();
  for (const { row, cells } of rows) {
    for (const cell of cells) {
      if (cell.kind !== 'seat' && cell.kind !== 'couch') {
        continue;
      }
      const key = selectionKey(row, cell);
      if (wanted.has(key) && cell.state !== 'unavailable') {
        selection.set(key, { row, cell });
      }
    }
  }
  return selection;
}

function firstColumn(cell: SelectableCell): number {
  return cell.kind === 'couch' ? cell.start : cell.column;
}
