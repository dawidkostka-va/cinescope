import { BookedItem, bookedItemId, formatPrice, priceOf, seatDescription, sortItems } from './booking';

const seat = (row: number, column: number): BookedItem => ({ kind: 'seat', row, column });
const couch = (row: number, start: number): BookedItem => ({ kind: 'couch', row, start, end: start + 1 });

describe('booking', () => {
  it('prices seats by row and a couch as a whole', () => {
    expect(formatPrice(priceOf(seat(5, 10)))).toBe('25.00 PLN');
    expect(formatPrice(priceOf(seat(1, 12)))).toBe('25.00 PLN');
    expect(formatPrice(priceOf(seat(6, 10)))).toBe('32.00 PLN');
    expect(formatPrice(priceOf(seat(14, 10)))).toBe('39.00 PLN');
    expect(formatPrice(priceOf(couch(15, 3)))).toBe('89.00 PLN');
  });

  it('describes a couch as a range and a seat by its column', () => {
    expect(seatDescription(couch(15, 3))).toBe('Couch 3-4');
    expect(seatDescription(seat(7, 12))).toBe('12');
  });

  it('identifies items by their first seat identifier', () => {
    expect(bookedItemId(seat(7, 12))).toBe('R7C12');
    expect(bookedItemId(couch(15, 3))).toBe('R15C3');
  });

  it('sorts items by row, then by column', () => {
    expect(sortItems([couch(15, 1), seat(7, 12), seat(2, 5), seat(7, 11)])).toEqual([
      seat(2, 5),
      seat(7, 11),
      seat(7, 12),
      couch(15, 1),
    ]);
  });
});
