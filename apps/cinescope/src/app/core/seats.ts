export const ROWS = 15;
export const COUCH_ROW = 15;
export const MAX_SEATS = 10;
export const COLUMNS = 24;
export const ACCESSIBLE_ROW = 1;
export const ACCESSIBLE_FROM = 10;
export const ACCESSIBLE_TO = 15;
export const COUCH_PRICE = 89;

export type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

export interface Ticket {
  row: number;
  columnStart: number;
  columnEnd: number;
  couch: boolean;
  ids: string[];
  price: number;
}

export const seatId = (row: number, column: number) => `R${row}C${column}`;

export function isEntranceSeat(row: number, column: number): boolean {
  return row <= 10 && column <= 4;
}

export function isAccessible(row: number, column: number): boolean {
  return row === ACCESSIBLE_ROW && column >= ACCESSIBLE_FROM && column <= ACCESSIBLE_TO;
}

export function seatPrice(row: number): number {
  if (row <= 5) {
    return 25;
  }
  return row <= 10 ? 32 : 39;
}

export function formatPrice(value: number): string {
  return `${value.toFixed(2)} PLN`;
}

export function parseSeatId(id: string): { row: number; column: number } {
  const match = /^R(\d+)C(\d+)$/.exec(id);
  return { row: Number(match?.[1]), column: Number(match?.[2]) };
}

export function ticketIds(row: number, columnStart: number): string[] {
  return row === COUCH_ROW
    ? [seatId(row, columnStart), seatId(row, columnStart + 1)]
    : [seatId(row, columnStart)];
}

export function ticketsFromSeats(ids: readonly string[]): Ticket[] {
  const tickets = new Map<string, Ticket>();
  for (const id of ids) {
    const { row, column } = parseSeatId(id);
    if (row === COUCH_ROW) {
      const columnStart = column % 2 === 0 ? column - 1 : column;
      tickets.set(`${row}-${columnStart}`, {
        row,
        columnStart,
        columnEnd: columnStart + 1,
        couch: true,
        ids: ticketIds(row, columnStart),
        price: COUCH_PRICE,
      });
    } else {
      tickets.set(`${row}-${column}`, {
        row,
        columnStart: column,
        columnEnd: column,
        couch: false,
        ids: [id],
        price: seatPrice(row),
      });
    }
  }
  return [...tickets.values()].sort((a, b) => a.row - b.row || a.columnStart - b.columnStart);
}

export function totalPrice(tickets: readonly Ticket[]): number {
  return tickets.reduce((sum, ticket) => sum + ticket.price, 0);
}

export function ticketDescription(ticket: Ticket): string {
  return ticket.couch
    ? `Couch ${ticket.columnStart}-${ticket.columnEnd}`
    : String(ticket.columnStart);
}
