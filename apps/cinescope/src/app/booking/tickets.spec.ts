import { bookingTotal, describeTicket, formatPrice, seatPrice, ticketsOf } from './tickets';

describe('tickets', () => {
  it('prices seats by row', () => {
    expect(seatPrice(1)).toBe(25);
    expect(seatPrice(5)).toBe(25);
    expect(seatPrice(6)).toBe(32);
    expect(seatPrice(10)).toBe(32);
    expect(seatPrice(11)).toBe(39);
    expect(seatPrice(14)).toBe(39);
  });

  it('formats prices with two decimals and the currency', () => {
    expect(formatPrice(25)).toBe('25.00 PLN');
    expect(formatPrice(121)).toBe('121.00 PLN');
  });

  it('turns a pair of row 15 seats into one couch, ordered by row and column', () => {
    const tickets = ticketsOf(['R15C4', 'R15C3', 'R7C12', 'R1C10']);

    expect(tickets.map((ticket) => [ticket.row, ticket.kind, ticket.column])).toEqual([
      [1, 'seat', 10],
      [7, 'seat', 12],
      [15, 'couch', 3],
    ]);
    expect(tickets[2].seatIds).toEqual(['R15C3', 'R15C4']);
    expect(tickets[2].price).toBe(89);
    expect(describeTicket(tickets[2])).toBe('Couch 3-4');
    expect(describeTicket(tickets[1])).toBe('12');
  });

  it('totals the prices of the booking', () => {
    expect(bookingTotal(['R1C10', 'R7C12', 'R15C1', 'R15C2'])).toBe(25 + 32 + 89);
    expect(bookingTotal([])).toBe(0);
  });
});
