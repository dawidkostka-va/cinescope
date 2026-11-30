import { couchState, seatState } from './auditorium';
import {
  describeUnit,
  seatCount,
  selectedSeatIds,
  SeatUnit,
  selectionRows,
  toggleUnit,
} from './selection';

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

describe('selection', () => {
  it('selects an available seat and deselects it on the next click', () => {
    const once = toggleUnit([], seat(7, 12));
    expect(once.units).toEqual([seat(7, 12)]);
    expect(toggleUnit(once.units, seat(7, 12)).units).toEqual([]);
  });

  it('counts a couch as two seats', () => {
    expect(seatCount([couch(15, 1), seat(7, 12)])).toBe(3);
    expect(selectedSeatIds([couch(15, 1)])).toEqual(new Set(['R15C1', 'R15C2']));
  });

  it('ignores a click that would exceed 10 seats and reports it', () => {
    const nine = Array.from({ length: 9 }, (_, index) => seat(7, index + 1));
    const ten = toggleUnit(nine, seat(7, 10));
    expect(ten.limitExceeded).toBe(false);
    expect(seatCount(ten.units)).toBe(10);

    const blocked = toggleUnit(ten.units, seat(7, 11));
    expect(blocked.limitExceeded).toBe(true);
    expect(blocked.units).toEqual(ten.units);
  });

  it('refuses a couch that would take the booking above 10 seats', () => {
    const nine = Array.from({ length: 9 }, (_, index) => seat(7, index + 1));
    const result = toggleUnit(nine, couch(15, 1));
    expect(result.limitExceeded).toBe(true);
    expect(result.units).toEqual(nine);
  });

  it('allows deselecting at the cap', () => {
    const full = [couch(15, 1), couch(15, 3), couch(15, 5), couch(15, 7), couch(15, 9)];
    expect(seatCount(full)).toBe(10);
    const result = toggleUnit(full, couch(15, 3));
    expect(result.limitExceeded).toBe(false);
    expect(result.units).toEqual([couch(15, 1), couch(15, 5), couch(15, 7), couch(15, 9)]);
  });

  it('lists the selection by row in ascending order, seats in column order', () => {
    const units = [couch(15, 1), seat(7, 12), seat(7, 11), seat(2, 20)];
    expect(selectionRows(units)).toEqual([
      { row: 2, seats: '20' },
      { row: 7, seats: '11, 12' },
      { row: 15, seats: '1-2' },
    ]);
    expect(selectionRows([])).toEqual([]);
  });

  it('describes a couch as a range of columns', () => {
    expect(describeUnit(couch(15, 3))).toBe('3-4');
    expect(describeUnit(seat(1, 10))).toBe('10');
  });

  it('shows selected seats and couches as selected, and sold ones as unavailable', () => {
    const selected = selectedSeatIds([seat(7, 12), couch(15, 1)]);
    const occupied = new Set(['R15C5']);
    expect(seatState(7, 12, new Set(), selected)).toBe('selected');
    expect(seatState(7, 13, new Set(), selected)).toBe('available');
    expect(seatState(1, 10, new Set(), new Set(['R1C10']))).toBe('selected');
    expect(seatState(1, 10, new Set(['R1C10']), new Set(['R1C10']))).toBe('unavailable');
    expect(couchState(15, 1, 2, occupied, selected)).toBe('selected');
    expect(couchState(15, 5, 6, occupied, selected)).toBe('unavailable');
    expect(couchState(15, 3, 4, occupied, selected)).toBe('available');
  });
});
