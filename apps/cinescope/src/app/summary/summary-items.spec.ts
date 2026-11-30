import { seatId } from '../seat-selection/auditorium';
import { summaryItems, totalLabel } from './summary-items';

describe('summaryItems', () => {
  it('lists seats and couches by row, then column, with their prices', () => {
    const items = summaryItems([seatId(15, 1), seatId(15, 2), seatId(7, 12), seatId(1, 10)]);

    expect(items.map((item) => [item.row, item.seat, item.priceLabel])).toEqual([
      [1, '10', '25.00 PLN'],
      [7, '12', '32.00 PLN'],
      [15, 'Couch 1-2', '89.00 PLN'],
    ]);
  });

  it('prices rows 11 to 14 at 39.00 PLN', () => {
    expect(summaryItems([seatId(11, 5)])[0].priceLabel).toBe('39.00 PLN');
  });

  it('builds the total from the listed prices', () => {
    const items = summaryItems([seatId(1, 10), seatId(7, 12), seatId(15, 1), seatId(15, 2)]);
    expect(totalLabel(items)).toBe('Total: 146.00 PLN');
  });

  it('shows Total: 0.00 PLN for an empty booking', () => {
    expect(totalLabel(summaryItems([]))).toBe('Total: 0.00 PLN');
  });
});
