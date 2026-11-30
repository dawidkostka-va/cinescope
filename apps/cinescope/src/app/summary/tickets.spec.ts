import { formatPrice, ticketsFor } from './tickets';

describe('ticketsFor', () => {
  it('prices seats by row band', () => {
    const prices = ticketsFor(['R1C5', 'R5C5', 'R6C5', 'R10C5', 'R11C5', 'R14C5']).map((t) => t.price);
    expect(prices).toEqual([25, 25, 32, 32, 39, 39]);
  });

  it('prices accessible seats in row 1 like the rest of row 1', () => {
    expect(ticketsFor(['R1C10'])[0].price).toBe(25);
  });

  it('lists a couch once at 89 PLN, described by its two columns', () => {
    const [couch] = ticketsFor(['R15C4', 'R15C3']);
    expect(couch.seatIds).toEqual(['R15C3', 'R15C4']);
    expect(couch.description).toBe('Couch 3-4');
    expect(couch.price).toBe(89);
    expect(ticketsFor(['R15C3', 'R15C4'])).toHaveLength(1);
  });

  it('describes a single seat by its column number', () => {
    expect(ticketsFor(['R7C12'])[0].description).toBe('12');
  });

  it('orders tickets by row and then by column', () => {
    const tickets = ticketsFor(['R15C1', 'R7C12', 'R7C11', 'R2C20']);
    expect(tickets.map((t) => `${t.row}:${t.column}`)).toEqual(['2:20', '7:11', '7:12', '15:1']);
  });

  it('ignores identifiers that are not seat identifiers', () => {
    expect(ticketsFor(['nonsense', 'R3C7'])).toHaveLength(1);
  });
});

describe('formatPrice', () => {
  it('prints two decimals and the PLN suffix', () => {
    expect(formatPrice(25)).toBe('25.00 PLN');
    expect(formatPrice(121)).toBe('121.00 PLN');
  });
});
