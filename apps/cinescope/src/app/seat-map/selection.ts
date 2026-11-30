import { AuditoriumCell, AuditoriumRow, cellIds, SeatState } from './auditorium';

/** Most seats one booking can hold; a couch counts as two. */
export const MAX_SEATS_PER_BOOKING = 10;

/** State a seat or couch is drawn in: its availability, or `selected` while it is in the selection. */
export type CellDisplayState = SeatState | 'selected';

/** The selection is a set of seat identifiers; a couch is selected when both of its identifiers are. */
export type Selection = ReadonlySet<string>;

export interface ToggleResult {
  selected: Selection;
  /** True when the click was ignored because it would take the booking above the cap. */
  limitExceeded: boolean;
}

export interface SelectedRow {
  row: number;
  /** Seat labels (`11`) and couch labels (`1-2`) in ascending column order. */
  labels: string[];
}

export function isCellSelected(cell: AuditoriumCell, selected: Selection): boolean {
  return cellIds(cell).every((id) => selected.has(id));
}

export function displayState(cell: AuditoriumCell, selected: Selection): CellDisplayState {
  return isCellSelected(cell, selected) ? 'selected' : cell.state;
}

/** Selects or deselects a cell as a whole. Unavailable cells are ignored. */
export function toggleCell(selected: Selection, cell: AuditoriumCell): ToggleResult {
  if (cell.state === 'unavailable') {
    return { selected, limitExceeded: false };
  }
  const ids = cellIds(cell);
  if (isCellSelected(cell, selected)) {
    const next = new Set(selected);
    ids.forEach((id) => next.delete(id));
    return { selected: next, limitExceeded: false };
  }
  if (selected.size + ids.length > MAX_SEATS_PER_BOOKING) {
    return { selected, limitExceeded: true };
  }
  return { selected: new Set([...selected, ...ids]), limitExceeded: false };
}

/** Removes a cell's seats from the selection, whatever their state. */
export function deselectCell(selected: Selection, cell: AuditoriumCell): Selection {
  const next = new Set(selected);
  cellIds(cell).forEach((id) => next.delete(id));
  return next;
}

/** The selected cells of the auditorium, in row order and then column order. */
export function selectedCells(rows: readonly AuditoriumRow[], selected: Selection): AuditoriumCell[] {
  return rows.flatMap((row) => row.cells.filter((cell) => isCellSelected(cell, selected)));
}

/** Label of a cell in the selected-seats panel: `11` for a seat, `1-2` for a couch. */
export function cellLabel(cell: AuditoriumCell): string {
  return cell.kind === 'seat' ? `${cell.column}` : `${cell.columnStart}-${cell.columnEnd}`;
}

/** One entry per row that has a selection, in ascending row order. */
export function selectionByRow(rows: readonly AuditoriumRow[], selected: Selection): SelectedRow[] {
  return rows
    .map((row) => ({
      row: row.row,
      labels: row.cells.filter((cell) => isCellSelected(cell, selected)).map(cellLabel),
    }))
    .filter((line) => line.labels.length > 0);
}
