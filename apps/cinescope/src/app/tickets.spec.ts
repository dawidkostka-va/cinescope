import { formatPrice, seatPrice, ticketsOf } from './tickets';

describe('seatPrice', () => {
  it('costs 25.00 PLN in rows 1 to 5 and 32.00 PLN in rows 6 to 10', () => {
    expect(seatPrice(1)).toBe(25);
    expect(seatPrice(5)).toBe(25);
    expect(seatPrice(6)).toBe(32);
    expect(seatPrice(10)).toBe(32);
  });

  it('costs 39.00 PLN in rows 11 to 14', () => {
    expect(seatPrice(11)).toBe(39);
    expect(seatPrice(14)).toBe(39);
  });
});

describe('formatPrice', () => {
  it('prints two decimals and the PLN suffix', () => {
    expect(formatPrice(25)).toBe('25.00 PLN');
    expect(formatPrice(121)).toBe('121.00 PLN');
  });
});

describe('ticketsOf', () => {
  it('describes a single seat by its column and prices it by row', () => {
    expect(ticketsOf(['R7C12'])).toEqual([
      { row: 7, column: 12, description: '12', ids: ['R7C12'], price: 32 },
    ]);
  });

  it('describes a couch as one ticket for both of its seats at 89.00 PLN', () => {
    expect(ticketsOf(['R15C3', 'R15C4'])).toEqual([
      { row: 15, column: 3, description: 'Couch 3-4', ids: ['R15C3', 'R15C4'], price: 89 },
    ]);
  });

  it('orders tickets by row and then by column', () => {
    const tickets = ticketsOf(['R15C5', 'R15C6', 'R7C12', 'R1C10', 'R7C11']);
    expect(tickets.map((ticket) => [ticket.row, ticket.description])).toEqual([
      [1, '10'],
      [7, '11'],
      [7, '12'],
      [15, 'Couch 5-6'],
    ]);
  });

  it('returns no tickets for an empty booking', () => {
    expect(ticketsOf([])).toEqual([]);
  });
});
