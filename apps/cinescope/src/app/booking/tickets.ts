/** Row whose seats are sold in couches only. */
const COUCH_ROW = 15;

const SEAT_ID_PATTERN = /^R(\d+)C(\d+)$/;

/** One line of the booking: a single seat, or a couch of two adjacent seats in row 15. */
export interface Ticket {
  kind: 'seat' | 'couch';
  row: number;
  /** The seat column, or the first column of a couch. */
  column: number;
  /** The identifiers the ticket occupies: one for a seat, two for a couch. */
  seatIds: string[];
  price: number;
}

/** `R<row>C<column>`, e.g. `R7C12`. */
function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

/** Price of one seat in the given row, in PLN (section 5.4). Row 15 is priced per couch. */
export function seatPrice(row: number): number {
  if (row <= 5) {
    return 25;
  }
  if (row <= 10) {
    return 32;
  }
  return 39;
}

const COUCH_PRICE = 89;

/** `25.00 PLN` */
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} PLN`;
}

/** Text of a ticket's seat: `12` for a seat, `Couch 3-4` for a couch. */
export function describeTicket(ticket: Ticket): string {
  return ticket.kind === 'couch' ? `Couch ${ticket.column}-${ticket.column + 1}` : `${ticket.column}`;
}

/** The tickets of a set of seat identifiers, ordered by row and then by column. */
export function ticketsOf(seatIds: readonly string[]): Ticket[] {
  const seats = seatIds
    .map((id) => SEAT_ID_PATTERN.exec(id))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => ({ row: Number(match[1]), column: Number(match[2]) }))
    .sort((a, b) => a.row - b.row || a.column - b.column);

  const tickets: Ticket[] = [];
  for (const { row, column } of seats) {
    if (row !== COUCH_ROW) {
      tickets.push({ kind: 'seat', row, column, seatIds: [seatId(row, column)], price: seatPrice(row) });
      continue;
    }
    // Couches cover columns 1-2, 3-4, ... so the first seat of each pair opens the couch and the second is absorbed.
    const start = column % 2 === 1 ? column : column - 1;
    const previous = tickets[tickets.length - 1];
    if (previous?.kind === 'couch' && previous.row === row && previous.column === start) {
      continue;
    }
    tickets.push({
      kind: 'couch',
      row,
      column: start,
      seatIds: [seatId(row, start), seatId(row, start + 1)],
      price: COUCH_PRICE,
    });
  }
  return tickets;
}

/** Sum of the prices of the tickets of a set of seat identifiers, in PLN. */
export function bookingTotal(seatIds: readonly string[]): number {
  return ticketsOf(seatIds).reduce((sum, ticket) => sum + ticket.price, 0);
}
