import { buildAuditorium, CouchCell, SeatCell } from '../seat-selection/auditorium';
import { formatPrice, priceOf, ticketsOf } from './tickets';

function seatAt(row: number, column: number): SeatCell {
  const cell = buildAuditorium(new Set())
    .find((r) => r.row === row)
    ?.cells.find((c): c is SeatCell => c.kind === 'seat' && c.column === column);
  if (!cell) {
    throw new Error(`no seat at row ${row}, column ${column}`);
  }
  return cell;
}

function couchAt(startColumn: number): CouchCell {
  const cell = buildAuditorium(new Set())
    .find((r) => r.row === 15)
    ?.cells.find((c): c is CouchCell => c.kind === 'couch' && c.startColumn === startColumn);
  if (!cell) {
    throw new Error(`no couch at column ${startColumn}`);
  }
  return cell;
}

describe('prices', () => {
  it('prices rows 1–5 (accessible seats included) at 25, rows 6–10 at 32 and rows 11–14 at 39', () => {
    expect(priceOf(seatAt(1, 10))).toBe(25);
    expect(priceOf(seatAt(5, 7))).toBe(25);
    expect(priceOf(seatAt(6, 7))).toBe(32);
    expect(priceOf(seatAt(10, 24))).toBe(32);
    expect(priceOf(seatAt(11, 5))).toBe(39);
    expect(priceOf(seatAt(14, 20))).toBe(39);
  });

  it('prices a couch at 89 as a whole', () => {
    expect(priceOf(couchAt(3))).toBe(89);
  });

  it('formats amounts with two decimals and the PLN suffix', () => {
    expect(formatPrice(121)).toBe('121.00 PLN');
    expect(formatPrice(25)).toBe('25.00 PLN');
  });
});

describe('ticketsOf', () => {
  it('lists seats and couches ordered by row and then by column, with couch descriptions', () => {
    const selected = new Set(['R15C1', 'R15C2', 'R7C12', 'R1C10']);
    const tickets = ticketsOf(selected);

    expect(tickets.map((t) => [t.row, t.seat, t.price])).toEqual([
      [1, '10', 25],
      [7, '12', 32],
      [15, 'Couch 1-2', 89],
    ]);
    expect(tickets[2].seatIds).toEqual(['R15C1', 'R15C2']);
  });

  it('does not list a couch that is only half selected', () => {
    expect(ticketsOf(new Set(['R15C1']))).toEqual([]);
  });
});
