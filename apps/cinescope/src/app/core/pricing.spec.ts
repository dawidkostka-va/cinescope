import { formatPrice, totalPrice, unitPrice } from './pricing';
import { SeatUnit } from './selection';

const seat = (row: number, column: number): SeatUnit => ({
  row,
  columnStart: column,
  columnEnd: column,
});
const couch = (row: number, columnStart: number): SeatUnit => ({
  row,
  columnStart,
  columnEnd: columnStart + 1,
});

describe('pricing', () => {
  it('prices rows 1–5 at 25.00, rows 6–10 at 32.00 and rows 11–14 at 39.00', () => {
    expect(formatPrice(unitPrice(seat(1, 10)))).toBe('25.00 PLN');
    expect(formatPrice(unitPrice(seat(5, 7)))).toBe('25.00 PLN');
    expect(formatPrice(unitPrice(seat(6, 7)))).toBe('32.00 PLN');
    expect(formatPrice(unitPrice(seat(10, 24)))).toBe('32.00 PLN');
    expect(formatPrice(unitPrice(seat(11, 1)))).toBe('39.00 PLN');
    expect(formatPrice(unitPrice(seat(14, 24)))).toBe('39.00 PLN');
  });

  it('prices a couch as one unit of 89.00', () => {
    expect(formatPrice(unitPrice(couch(15, 3)))).toBe('89.00 PLN');
  });

  it('sums the prices of the units', () => {
    expect(totalPrice([seat(1, 10), seat(7, 12), couch(15, 3)])).toBe(146);
    expect(totalPrice([])).toBe(0);
  });
});
