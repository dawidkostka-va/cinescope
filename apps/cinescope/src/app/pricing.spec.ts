import { buildAuditorium, AuditoriumCell } from './seat-map/auditorium';
import { formatPrice, priceOf } from './pricing';

function cellAt(row: number, column: number): AuditoriumCell {
  const cell = buildAuditorium([])[row - 1].cells.find((c) =>
    c.kind === 'seat' ? c.column === column : c.columnStart === column,
  );
  if (!cell) {
    throw new Error(`no cell at row ${row}, column ${column}`);
  }
  return cell;
}

describe('priceOf', () => {
  it('prices rows 1–5, including accessible seats, at 25 PLN', () => {
    expect(priceOf(cellAt(1, 5))).toBe(25);
    expect(priceOf(cellAt(1, 12))).toBe(25);
    expect(priceOf(cellAt(5, 20))).toBe(25);
  });

  it('prices rows 6–10 at 32 PLN and rows 11–14 at 39 PLN', () => {
    expect(priceOf(cellAt(6, 5))).toBe(32);
    expect(priceOf(cellAt(10, 24))).toBe(32);
    expect(priceOf(cellAt(11, 1))).toBe(39);
    expect(priceOf(cellAt(14, 24))).toBe(39);
  });

  it('prices a couch at 89 PLN as a whole', () => {
    expect(priceOf(cellAt(15, 1))).toBe(89);
    expect(priceOf(cellAt(15, 23))).toBe(89);
  });
});

describe('formatPrice', () => {
  it('prints two decimals and the PLN suffix', () => {
    expect(formatPrice(25)).toBe('25.00 PLN');
    expect(formatPrice(146)).toBe('146.00 PLN');
  });
});
