import { buildAuditorium } from '../seat-selection/auditorium';
import { columnLabelOf, isSelected, SelectableCell, seatIdsOf } from '../seat-selection/selection';

/** One line of the summary: a single seat or a couch. */
export interface Ticket {
  /** Identifies the ticket within a booking. */
  key: string;
  /** Seat identifiers the ticket covers: one for a seat, both for a couch. */
  seatIds: string[];
  row: number;
  /** `12` for a seat, `Couch 3-4` for a couch. */
  seat: string;
  /** Price in PLN. */
  price: number;
}

const COUCH_PRICE = 89;

/** Price of a seat or couch in PLN (section 5.4). */
export function priceOf(cell: SelectableCell): number {
  if (cell.kind === 'couch') {
    return COUCH_PRICE;
  }
  if (cell.row <= 5) {
    return 25;
  }
  if (cell.row <= 10) {
    return 32;
  }
  return 39;
}

/** The tickets for a set of selected seat identifiers, ordered by row and then by column. */
export function ticketsOf(selected: ReadonlySet<string>): Ticket[] {
  return buildAuditorium(new Set()).flatMap((row) =>
    row.cells.flatMap((cell) => (cell.kind !== 'aisle' && isSelected(cell, selected) ? [toTicket(cell)] : [])),
  );
}

/** Formats an amount in PLN with two decimals, e.g. `121.00 PLN`. */
export function formatPrice(pln: number): string {
  return `${pln.toFixed(2)} PLN`;
}

function toTicket(cell: SelectableCell): Ticket {
  const seatIds = seatIdsOf(cell);
  return {
    key: seatIds.join(','),
    seatIds,
    row: cell.row,
    seat: cell.kind === 'couch' ? `Couch ${columnLabelOf(cell)}` : columnLabelOf(cell),
    price: priceOf(cell),
  };
}
