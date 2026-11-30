import { buildAuditorium, seatId, summarizeSelection } from './auditorium';

describe('buildAuditorium', () => {
  const auditorium = buildAuditorium([]);
  const rowOf = (row: number) => auditorium[row - 1];
  const columnsOf = (row: number) =>
    rowOf(row)
      .cells.filter((cell) => cell.kind === 'seat')
      .map((cell) => cell.column);

  it('has 15 rows numbered 1 to 15', () => {
    expect(auditorium.map((row) => row.row)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  });

  it('has columns 1 to 24 in rows 11 to 15, and columns 5 to 24 in rows 1 to 10', () => {
    const all = Array.from({ length: 24 }, (_, i) => i + 1);
    const fromFive = all.slice(4);
    for (let row = 1; row <= 10; row++) {
      expect(columnsOf(row)).toEqual(fromFive);
    }
    for (let row = 11; row <= 14; row++) {
      expect(columnsOf(row)).toEqual(all);
    }
  });

  it('places two aisles in every row, between columns 4 and 5 and between 20 and 21', () => {
    for (const row of auditorium) {
      const aisleIndexes = row.cells.flatMap((cell, index) =>
        cell.kind === 'aisle' ? [index] : [],
      );
      expect(aisleIndexes).toHaveLength(2);
      const [first, second] = aisleIndexes;
      // Row 15 is made of couches, so the neighbours of the aisles are the couches starting at these columns.
      const kind = row.row === 15 ? 'couch' : 'seat';
      const [beforeFirst, afterFirst, beforeSecond, afterSecond] =
        row.row === 15 ? [3, 5, 19, 21] : [4, 5, 20, 21];
      // Left of the first aisle: the empty entrance in rows 1 to 10, column 4 (or the couch 3-4) otherwise.
      expect(row.cells[first - 1]).toMatchObject(
        row.row <= 10 ? { kind: 'entrance' } : { kind, column: beforeFirst },
      );
      expect(row.cells[first + 1]).toMatchObject({ kind, column: afterFirst });
      expect(row.cells[second - 1]).toMatchObject({ kind, column: beforeSecond });
      expect(row.cells[second + 1]).toMatchObject({ kind, column: afterSecond });
    }
  });

  it('marks row 1 columns 10 to 15 as accessible and nothing else', () => {
    const accessible = rowOf(1)
      .cells.filter((cell) => cell.state === 'accessible')
      .map((cell) => cell.column);
    expect(accessible).toEqual([10, 11, 12, 13, 14, 15]);
    expect(
      auditorium.flatMap((row) => row.cells).filter((cell) => cell.state === 'accessible'),
    ).toHaveLength(6);
  });

  it('renders 12 couches of two adjacent columns in row 15', () => {
    const couches = rowOf(15).cells.filter((cell) => cell.kind === 'couch');
    expect(couches.map((couch) => [couch.column, couch.columnEnd])).toEqual(
      Array.from({ length: 12 }, (_, i) => [i * 2 + 1, i * 2 + 2]),
    );
    expect(rowOf(15).cells.some((cell) => cell.kind === 'seat')).toBe(false);
  });

  it('has 308 selectable elements in total', () => {
    const selectable = auditorium
      .flatMap((row) => row.cells)
      .filter((cell) => cell.kind === 'seat' || cell.kind === 'couch');
    expect(selectable).toHaveLength(308);
  });

  it('marks occupied seats unavailable, including accessible ones', () => {
    const layout = buildAuditorium([seatId(3, 7), seatId(1, 10)]);
    const state = (row: number, column: number) =>
      layout[row - 1].cells.find((cell) => cell.kind === 'seat' && cell.column === column)?.state;
    expect(state(3, 7)).toBe('unavailable');
    expect(state(1, 10)).toBe('unavailable');
    expect(state(3, 8)).toBe('available');
    expect(state(1, 11)).toBe('accessible');
  });

  it('marks a couch unavailable when either of its seats is occupied', () => {
    const layout = buildAuditorium([seatId(15, 6)]);
    const couch = layout[14].cells.find((cell) => cell.kind === 'couch' && cell.column === 5);
    const neighbour = layout[14].cells.find((cell) => cell.kind === 'couch' && cell.column === 7);
    expect(couch?.state).toBe('unavailable');
    expect(neighbour?.state).toBe('available');
  });

  it('draws selected seats and couches as selected only when all their seats are selected', () => {
    const layout = buildAuditorium(
      [],
      new Set([seatId(1, 10), seatId(15, 1), seatId(15, 2), seatId(15, 3)]),
    );
    const state = (row: number, column: number) =>
      layout[row - 1].cells.find((cell) => cell.column === column)?.state;
    expect(state(1, 10)).toBe('selected');
    expect(state(1, 11)).toBe('accessible');
    expect(
      layout[14].cells.filter((cell) => cell.state === 'selected').map((cell) => cell.column),
    ).toEqual([1]);
  });

  it('summarises the selection by row with couches as ranges and counts a couch as two seats', () => {
    const layout = buildAuditorium(
      [],
      new Set([seatId(7, 12), seatId(7, 11), seatId(15, 3), seatId(15, 4)]),
    );
    expect(summarizeSelection(layout)).toEqual({
      count: 4,
      lines: [
        { row: 7, seats: '11, 12' },
        { row: 15, seats: '3-4' },
      ],
    });
    expect(summarizeSelection(buildAuditorium([])).count).toBe(0);
  });
});
