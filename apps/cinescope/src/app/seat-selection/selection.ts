import { CouchCell, SeatCell, seatId } from './auditorium';

/** Most seats one booking can hold. A couch counts as two. */
export const MAX_SEATS_PER_BOOKING = 10;

/** A cell the customer can select: a single seat or a couch. */
export type SelectableCell = SeatCell | CouchCell;

/** Seat identifiers a selectable cell occupies: one for a seat, both for a couch. */
export function seatIdsOf(cell: SelectableCell): string[] {
  return cell.kind === 'seat'
    ? [seatId(cell.row, cell.column)]
    : [seatId(cell.row, cell.startColumn), seatId(cell.row, cell.endColumn)];
}

/** The column part of a seat's description: `12` for a seat, `3-4` for a couch. */
export function columnLabelOf(cell: SelectableCell): string {
  return cell.kind === 'seat' ? String(cell.column) : `${cell.startColumn}-${cell.endColumn}`;
}

/** A cell is selected when all of its seat identifiers are selected; couches are never half-selected. */
export function isSelected(cell: SelectableCell, selected: ReadonlySet<string>): boolean {
  return seatIdsOf(cell).every((id) => selected.has(id));
}
