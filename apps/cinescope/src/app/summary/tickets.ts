import { COUCH_ROW, parseSeatId, seatId } from '../seat-selection/auditorium';

/** One summary item: a single seat, or a couch (two seats) sold as one unit. */
export interface Ticket {
  /** Identifiers the ticket covers: one for a seat, two for a couch. */
  seatIds: string[];
  row: number;
  /** The seat's column, or the first column of a couch. Used for ordering. */
  column: number;
  /** `12` for a seat, `Couch 3-4` for a couch (section 6). */
  description: string;
  price: number;
}

const COUCH_PRICE = 89;

/** Price of one seat by row (section 5.4). Row 15 is sold as couches only. */
function seatPrice(row: number): number {
  if (row <= 5) {
    return 25;
  }
  return row <= 10 ? 32 : 39;
}

/** Formats an amount as `25.00 PLN`. */
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} PLN`;
}

/**
 * Turns the selected seat identifiers into tickets, ordered by row and then by column. In row 15
 * every selected identifier belongs to a couch, so each couch is listed once, under its odd column.
 */
export function ticketsFor(seatIds: readonly string[]): Ticket[] {
  const tickets: Ticket[] = [];
  for (const id of seatIds) {
    const parsed = parseSeatId(id);
    if (parsed === null) {
      continue;
    }
    const { row, column } = parsed;
    if (row !== COUCH_ROW) {
      tickets.push({ seatIds: [id], row, column, description: `${column}`, price: seatPrice(row) });
    } else if (column % 2 === 1) {
      tickets.push({
        seatIds: [id, seatId(row, column + 1)],
        row,
        column,
        description: `Couch ${column}-${column + 1}`,
        price: COUCH_PRICE,
      });
    }
  }
  return tickets.sort((a, b) => a.row - b.row || a.column - b.column);
}
