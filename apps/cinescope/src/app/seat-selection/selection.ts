// Seat selection rules (spec sections 5.2 and 5.5).

import { AuditoriumRow, SeatState, SeatUnit } from './auditorium';

/** A booking holds at most this many seats; a couch counts as two. */
export const MAX_SEATS = 10;

/** State shown on a seat: its own state, or `selected` while it is in the selection. */
export type DisplayState = SeatState | 'selected';

export function isUnitSelected(unit: SeatUnit, selected: ReadonlySet<string>): boolean {
  return unit.identifiers.every((id) => selected.has(id));
}

export function displayState(unit: SeatUnit, selected: ReadonlySet<string>): DisplayState {
  if (unit.state === 'unavailable') {
    return 'unavailable';
  }
  return isUnitSelected(unit, selected) ? 'selected' : unit.state;
}

export interface ToggleResult {
  selected: ReadonlySet<string>;
  /** True when the click would take the booking above the limit and was ignored. */
  limitReached: boolean;
}

/**
 * Applies a click on a seat or couch. Unavailable units are ignored; a selected unit is
 * deselected; an available unit is selected unless that would exceed `MAX_SEATS`.
 */
export function toggleUnit(selected: ReadonlySet<string>, unit: SeatUnit): ToggleResult {
  if (unit.state === 'unavailable') {
    return { selected, limitReached: false };
  }
  const next = new Set(selected);
  if (isUnitSelected(unit, selected)) {
    unit.identifiers.forEach((id) => next.delete(id));
    return { selected: next, limitReached: false };
  }
  if (selected.size + unit.identifiers.length > MAX_SEATS) {
    return { selected, limitReached: true };
  }
  unit.identifiers.forEach((id) => next.add(id));
  return { selected: next, limitReached: false };
}

export interface SelectedRowLine {
  row: number;
  /** Seats of the row in column order: `11, 12` or `1-2`. */
  seats: string;
}

/** Selected seats grouped by row, rows ascending. Units are already in column order. */
export function selectedRowLines(
  rows: readonly AuditoriumRow[],
  selected: ReadonlySet<string>,
): SelectedRowLine[] {
  return rows.flatMap((row) => {
    const parts = row.units
      .filter((unit) => isUnitSelected(unit, selected))
      .map((unit) =>
        unit.couch ? `${unit.columnStart}-${unit.columnEnd}` : `${unit.columnStart}`,
      );
    return parts.length > 0 ? [{ row: row.number, seats: parts.join(', ') }] : [];
  });
}
