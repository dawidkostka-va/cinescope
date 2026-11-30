import { COUCH_ROW, seatId } from './seat-selection/auditorium';

/** One line of the summary: a seat, or a couch covering two seats (section 6). */
export interface Ticket {
  row: number;
  /** Column where the ticket starts; used for ordering. */
  column: number;
  /** The seat's column number, or `Couch <a>-<b>` for a couch. */
  description: string;
  /** Seat identifiers the ticket covers. */
  ids: string[];
  /** Price in PLN (section 5.4). */
  price: number;
}

const SEAT_ID_PATTERN = /^R(\d+)C(\d+)$/;
const COUCH_PRICE = 89;

/** Price of one seat in the given row (section 5.4). Accessible seats are in row 1, which costs the same as rows 1–5. */
export function seatPrice(row: number): number {
  if (row <= 5) {
    return 25;
  }
  return row <= 10 ? 32 : 39;
}

/** Formats an amount as `25.00 PLN`. */
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} PLN`;
}

/** The tickets of a set of selected seat identifiers, ordered by row and then by column. */
export function ticketsOf(seatIds: readonly string[]): Ticket[] {
  const selected = new Set(seatIds);
  const tickets: Ticket[] = [];
  for (const id of selected) {
    const match = SEAT_ID_PATTERN.exec(id);
    if (!match) {
      continue;
    }
    const row = Number(match[1]);
    const column = Number(match[2]);
    if (row !== COUCH_ROW) {
      tickets.push({ row, column, description: `${column}`, ids: [id], price: seatPrice(row) });
    } else if (column % 2 === 1 && selected.has(seatId(row, column + 1))) {
      // Couches cover columns 1–2, 3–4, …; the odd column starts the couch.
      tickets.push({
        row,
        column,
        description: `Couch ${column}-${column + 1}`,
        ids: [id, seatId(row, column + 1)],
        price: COUCH_PRICE,
      });
    }
  }
  return tickets.sort((a, b) => a.row - b.row || a.column - b.column);
}
