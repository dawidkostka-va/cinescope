import { buildAuditorium, AuditoriumCell } from './auditorium';
import { cellLabel, displayState, MAX_SEATS_PER_BOOKING, selectionByRow, toggleCell } from './selection';

function cellAt(row: number, column: number, occupied: string[] = []): AuditoriumCell {
  const cell = buildAuditorium(occupied)[row - 1].cells.find((c) =>
    c.kind === 'seat' ? c.column === column : c.columnStart === column,
  );
  if (!cell) {
    throw new Error(`no cell at row ${row}, column ${column}`);
  }
  return cell;
}

const empty = new Set<string>();

describe('toggleCell', () => {
  it('selects an available seat and deselects it on the next click', () => {
    const selected = toggleCell(empty, cellAt(7, 12)).selected;
    expect([...selected]).toEqual(['R7C12']);
    expect([...toggleCell(selected, cellAt(7, 12)).selected]).toEqual([]);
  });

  it('selects a couch as both of its seats and deselects it as a whole', () => {
    const selected = toggleCell(empty, cellAt(15, 3)).selected;
    expect([...selected].sort()).toEqual(['R15C3', 'R15C4']);
    expect(toggleCell(selected, cellAt(15, 3)).selected.size).toBe(0);
  });

  it('ignores clicks on unavailable seats and couches', () => {
    const occupied = ['R3C7', 'R15C6'];
    expect(toggleCell(empty, cellAt(3, 7, occupied)).selected.size).toBe(0);
    expect(toggleCell(empty, cellAt(15, 5, occupied)).selected.size).toBe(0);
    expect(toggleCell(empty, cellAt(15, 7, occupied)).selected.size).toBe(2);
  });

  it('counts a couch as two seats against the cap', () => {
    let selected: ReadonlySet<string> = empty;
    for (let column = 1; column <= 9; column += 2) {
      selected = toggleCell(selected, cellAt(15, column)).selected;
    }
    expect(selected.size).toBe(10);
    const result = toggleCell(selected, cellAt(15, 19));
    expect(result.limitExceeded).toBe(true);
    expect(result.selected.size).toBe(10);
  });

  it('ignores a seat that would take the booking above the cap', () => {
    let selected: ReadonlySet<string> = empty;
    for (let column = 5; column < 5 + MAX_SEATS_PER_BOOKING; column++) {
      selected = toggleCell(selected, cellAt(6, column)).selected;
    }
    const result = toggleCell(selected, cellAt(6, 20));
    expect(result.limitExceeded).toBe(true);
    expect(result.selected).toBe(selected);
  });

  it('still allows deselecting at the cap', () => {
    let selected: ReadonlySet<string> = empty;
    for (let column = 5; column < 5 + MAX_SEATS_PER_BOOKING; column++) {
      selected = toggleCell(selected, cellAt(6, column)).selected;
    }
    const result = toggleCell(selected, cellAt(6, 5));
    expect(result.limitExceeded).toBe(false);
    expect(result.selected.size).toBe(MAX_SEATS_PER_BOOKING - 1);
  });
});

describe('displayState', () => {
  it('shows selected seats and couches as selected, and other cells by their availability', () => {
    const selected = new Set(['R1C10', 'R15C1', 'R15C2']);
    expect(displayState(cellAt(1, 10), selected)).toBe('selected');
    expect(displayState(cellAt(1, 11), selected)).toBe('accessible');
    expect(displayState(cellAt(15, 1), selected)).toBe('selected');
    expect(displayState(cellAt(15, 3), selected)).toBe('available');
    expect(displayState(cellAt(7, 12, ['R7C12']), new Set())).toBe('unavailable');
  });
});

describe('selectionByRow', () => {
  it('lists rows in ascending order with seats in column order and couches as ranges', () => {
    const rows = buildAuditorium([]);
    const selected = new Set(['R15C1', 'R15C2', 'R7C12', 'R7C11', 'R2C20']);
    expect(selectionByRow(rows, selected)).toEqual([
      { row: 2, labels: ['20'] },
      { row: 7, labels: ['11', '12'] },
      { row: 15, labels: ['1-2'] },
    ]);
  });

  it('is empty when nothing is selected', () => {
    expect(selectionByRow(buildAuditorium([]), empty)).toEqual([]);
  });
});

describe('cellLabel', () => {
  it('labels a seat by its column and a couch by its two columns', () => {
    expect(cellLabel(cellAt(7, 12))).toBe('12');
    expect(cellLabel(cellAt(15, 3))).toBe('3-4');
  });
});
