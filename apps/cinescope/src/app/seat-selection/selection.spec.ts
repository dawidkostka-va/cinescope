import { buildAuditorium, seatId } from './auditorium';
import { displayState, selectedRowLines, toggleUnit } from './selection';

describe('selection rules', () => {
  const rows = buildAuditorium([seatId(3, 7)]);
  const findUnit = (rowList: typeof rows, row: number, column: number, couch: boolean) => {
    const unit = rowList[row - 1].units.find(
      (candidate) => candidate.couch === couch && candidate.columnStart === column,
    );
    if (!unit) {
      throw new Error(`no unit at row ${row} column ${column}`);
    }
    return unit;
  };
  const unitAt = (row: number, column: number) => findUnit(rows, row, column, false);
  const couchAt = (row: number, column: number) => findUnit(rows, row, column, true);

  it('selects an available seat and deselects it on the next click', () => {
    const selected = toggleUnit(new Set(), unitAt(7, 12)).selected;
    expect([...selected]).toEqual([seatId(7, 12)]);
    expect([...toggleUnit(selected, unitAt(7, 12)).selected]).toEqual([]);
  });

  it('ignores clicks on unavailable seats and couches', () => {
    const occupied = buildAuditorium([seatId(3, 7), seatId(15, 6)]);
    const seat = findUnit(occupied, 3, 7, false);
    const couch = findUnit(occupied, 15, 5, true);
    expect(toggleUnit(new Set(), seat)).toEqual({ selected: new Set(), limitReached: false });
    expect(toggleUnit(new Set(), couch)).toEqual({ selected: new Set(), limitReached: false });
  });

  it('selects a couch as both of its seats', () => {
    const selected = toggleUnit(new Set(), couchAt(15, 3)).selected;
    expect([...selected].sort()).toEqual([seatId(15, 3), seatId(15, 4)]);
    expect(displayState(couchAt(15, 3), selected)).toBe('selected');
    expect(displayState(couchAt(15, 5), selected)).toBe('available');
  });

  it('reports a selected accessible seat as selected and an occupied one as unavailable', () => {
    const selected = toggleUnit(new Set(), unitAt(1, 10)).selected;
    expect(displayState(unitAt(1, 10), selected)).toBe('selected');
    expect(displayState(unitAt(1, 11), selected)).toBe('accessible');
    expect(displayState(unitAt(3, 7), new Set())).toBe('unavailable');
  });

  it('caps the selection at 10 seats and ignores the click that would exceed it', () => {
    let selected: ReadonlySet<string> = new Set();
    for (const column of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      selected = toggleUnit(selected, unitAt(11, column)).selected;
    }
    expect(selected.size).toBe(10);
    const result = toggleUnit(selected, unitAt(11, 11));
    expect(result.limitReached).toBe(true);
    expect(result.selected).toBe(selected);
  });

  it('counts a couch as two seats against the cap', () => {
    let selected: ReadonlySet<string> = new Set();
    for (const column of [1, 2, 3, 4, 5, 6, 7, 8]) {
      selected = toggleUnit(selected, unitAt(11, column)).selected;
    }
    // Eight seats selected: a couch would make 10, which is allowed.
    selected = toggleUnit(selected, couchAt(15, 1)).selected;
    expect(selected.size).toBe(10);
    // A further couch would make 12.
    expect(toggleUnit(selected, couchAt(15, 3)).limitReached).toBe(true);
    // With nine seats selected, a couch would make 11: refused.
    let nine: ReadonlySet<string> = new Set();
    for (const column of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      nine = toggleUnit(nine, unitAt(11, column)).selected;
    }
    const refused = toggleUnit(nine, couchAt(15, 1));
    expect(refused.limitReached).toBe(true);
    expect(refused.selected.size).toBe(9);
  });

  it('allows deselecting at the cap', () => {
    let selected: ReadonlySet<string> = new Set();
    for (const column of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      selected = toggleUnit(selected, unitAt(11, column)).selected;
    }
    const result = toggleUnit(selected, unitAt(11, 10));
    expect(result.limitReached).toBe(false);
    expect(result.selected.size).toBe(9);
  });

  it('groups the selection by row in ascending order, couches as a-b', () => {
    let selected: ReadonlySet<string> = new Set();
    selected = toggleUnit(selected, unitAt(7, 12)).selected;
    selected = toggleUnit(selected, couchAt(15, 1)).selected;
    selected = toggleUnit(selected, unitAt(7, 11)).selected;
    selected = toggleUnit(selected, unitAt(2, 9)).selected;
    expect(selectedRowLines(rows, selected)).toEqual([
      { row: 2, seats: '9' },
      { row: 7, seats: '11, 12' },
      { row: 15, seats: '1-2' },
    ]);
    expect(selectedRowLines(rows, new Set())).toEqual([]);
  });
});
