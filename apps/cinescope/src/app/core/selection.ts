import { seatIdentifier } from './auditorium';

/** Most seats one booking can hold; a couch counts as two. */
export const MAX_SEATS_PER_BOOKING = 10;

/**
 * A seat, or a couch covering two adjacent columns, as one selectable unit. A couch is
 * selected, deselected and priced as a whole.
 */
export interface SeatUnit {
  row: number;
  columnStart: number;
  /** Equal to `columnStart` for a single seat, `columnStart + 1` for a couch. */
  columnEnd: number;
}

export interface SelectionRow {
  row: number;
  /** `11, 12` for seats, `1-2` for a couch, joined with `, `. */
  seats: string;
}

export interface ToggleResult {
  units: SeatUnit[];
  /** True when the click was ignored because it would exceed the seat cap. */
  limitExceeded: boolean;
}

export function isCouch(unit: SeatUnit): boolean {
  return unit.columnEnd > unit.columnStart;
}

export function unitSeatCount(unit: SeatUnit): number {
  return unit.columnEnd - unit.columnStart + 1;
}

/** The seat identifiers the unit occupies; a couch contributes both of its identifiers. */
export function unitSeatIds(unit: SeatUnit): string[] {
  const ids: string[] = [];
  for (let column = unit.columnStart; column <= unit.columnEnd; column += 1) {
    ids.push(seatIdentifier(unit.row, column));
  }
  return ids;
}

export function sameUnit(a: SeatUnit, b: SeatUnit): boolean {
  return a.row === b.row && a.columnStart === b.columnStart && a.columnEnd === b.columnEnd;
}

export function seatCount(units: readonly SeatUnit[]): number {
  return units.reduce((sum, unit) => sum + unitSeatCount(unit), 0);
}

export function selectedSeatIds(units: readonly SeatUnit[]): Set<string> {
  return new Set(units.flatMap(unitSeatIds));
}

/** The panel description of a unit: its column, or `<a>-<b>` for a couch. */
export function describeUnit(unit: SeatUnit): string {
  return isCouch(unit) ? `${unit.columnStart}-${unit.columnEnd}` : `${unit.columnStart}`;
}

/**
 * Selects the unit when it is free, deselects it when it is already selected. Deselecting is
 * always allowed; selecting is ignored when it would take the booking above the cap.
 */
export function toggleUnit(units: readonly SeatUnit[], unit: SeatUnit): ToggleResult {
  if (units.some((selected) => sameUnit(selected, unit))) {
    return {
      units: units.filter((selected) => !sameUnit(selected, unit)),
      limitExceeded: false,
    };
  }
  if (seatCount(units) + unitSeatCount(unit) > MAX_SEATS_PER_BOOKING) {
    return { units: [...units], limitExceeded: true };
  }
  return { units: [...units, unit], limitExceeded: false };
}

/** A copy of the units ordered by row, then by column. */
export function sortUnits(units: readonly SeatUnit[]): SeatUnit[] {
  return [...units].sort((a, b) => a.row - b.row || a.columnStart - b.columnStart);
}

/** One line per row that has a selection, rows ascending, seats in column order. */
export function selectionRows(units: readonly SeatUnit[]): SelectionRow[] {
  const sorted = sortUnits(units);
  const rows: { row: number; parts: string[] }[] = [];
  for (const unit of sorted) {
    const last = rows[rows.length - 1];
    if (last?.row === unit.row) {
      last.parts.push(describeUnit(unit));
    } else {
      rows.push({ row: unit.row, parts: [describeUnit(unit)] });
    }
  }
  return rows.map(({ row, parts }) => ({ row, seats: parts.join(', ') }));
}
