import { seatId } from './auditorium';

/** One line of the summary: a single seat, or a couch covering two adjacent columns. */
export interface Ticket {
  row: number;
  /** Identifiers covered by the ticket, in column order. */
  ids: string[];
  /** `12` for a seat, `Couch 3-4` for a couch. */
  description: string;
  /** In PLN. */
  price: number;
}

const COUCH_ROW = 15;
const SEAT_ID = /^R(\d+)C(\d+)$/;

/** Price in PLN of a seat in the given row, or of a couch (section 5.4). */
function priceOf(row: number, couch: boolean): number {
  if (couch) {
    return 89;
  }
  if (row <= 5) {
    return 25;
  }
  if (row <= 10) {
    return 32;
  }
  return 39;
}

/**
 * Groups selected seat identifiers into tickets, ordered by row and then by column. Row 15
 * holds only couches, which cover columns 2k-1 and 2k.
 */
export function ticketsOf(seats: readonly string[]): Ticket[] {
  const starts = new Map<string, { row: number; start: number }>();
  for (const id of seats) {
    const match = SEAT_ID.exec(id);
    if (!match) {
      continue;
    }
    const row = Number(match[1]);
    const column = Number(match[2]);
    const start = row === COUCH_ROW && column % 2 === 0 ? column - 1 : column;
    starts.set(`${row}:${start}`, { row, start });
  }

  return [...starts.values()]
    .sort((a, b) => a.row - b.row || a.start - b.start)
    .map(({ row, start }) => {
      if (row === COUCH_ROW) {
        const end = start + 1;
        return {
          row,
          ids: [seatId(row, start), seatId(row, end)],
          description: `Couch ${start}-${end}`,
          price: priceOf(row, true),
        };
      }
      return {
        row,
        ids: [seatId(row, start)],
        description: `${start}`,
        price: priceOf(row, false),
      };
    });
}

/** Money as `25.00 PLN`. */
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} PLN`;
}
