import { AuditoriumCell, buildAuditorium, seatId } from './auditorium';

function cellsOf(rowNumber: number, occupied: string[] = []): AuditoriumCell[] {
  const row = buildAuditorium(new Set(occupied)).find((r) => r.row === rowNumber);
  if (!row) {
    throw new Error(`no row ${rowNumber}`);
  }
  return row.cells;
}

describe('buildAuditorium', () => {
  it('has 15 rows numbered 1 to 15', () => {
    expect(buildAuditorium(new Set()).map((r) => r.row)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  });

  it('has 308 selectable elements: 200 seats in rows 1–10, 96 in rows 11–14, 12 couches in row 15', () => {
    const cells = buildAuditorium(new Set()).flatMap((r) => r.cells);
    const seatsIn = (from: number, to: number) =>
      cells.filter((c) => c.kind === 'seat' && c.row >= from && c.row <= to).length;
    expect(seatsIn(1, 10)).toBe(200);
    expect(seatsIn(11, 14)).toBe(96);
    expect(cells.filter((c) => c.kind === 'couch')).toHaveLength(12);
    expect(seatsIn(1, 15) + cells.filter((c) => c.kind === 'couch').length).toBe(308);
  });

  it('numbers rows 1–10 from column 5 and rows 11–14 from column 1', () => {
    const seatColumns = (row: number) =>
      cellsOf(row).flatMap((c) => (c.kind === 'seat' ? [c.column] : []));
    expect(seatColumns(1)).toEqual(Array.from({ length: 20 }, (_, i) => i + 5));
    expect(seatColumns(10)).toEqual(Array.from({ length: 20 }, (_, i) => i + 5));
    expect(seatColumns(11)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
  });

  it('places both aisles in every row, and the entrance space in rows 1–10 is not an aisle', () => {
    for (const row of buildAuditorium(new Set())) {
      const aisles = row.cells.filter((c) => c.kind === 'aisle').map((c) => c.gridColumn);
      expect(aisles).toEqual(['6', '23']);
    }
  });

  it('marks row 1 columns 10–15 as accessible', () => {
    const accessible = cellsOf(1).flatMap((c) => (c.kind === 'seat' && c.state === 'accessible' ? [c.column] : []));
    expect(accessible).toEqual([10, 11, 12, 13, 14, 15]);
  });

  it('renders 12 couches in row 15 covering columns 1–2 through 23–24', () => {
    const couches = cellsOf(15).flatMap((c) => (c.kind === 'couch' ? [[c.startColumn, c.endColumn]] : []));
    expect(couches).toEqual([
      [1, 2], [3, 4], [5, 6], [7, 8], [9, 10], [11, 12],
      [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24],
    ]);
  });

  it('marks occupied seats unavailable and a couch unavailable when either seat is occupied', () => {
    const cells = [...cellsOf(7, [seatId(7, 12)]), ...cellsOf(15, [seatId(15, 6)])];
    expect(cells.find((c) => c.kind === 'seat' && c.row === 7 && c.column === 12)).toMatchObject({
      state: 'unavailable',
    });
    expect(cells.find((c) => c.kind === 'couch' && c.startColumn === 5)).toMatchObject({ state: 'unavailable' });
    expect(cells.find((c) => c.kind === 'couch' && c.startColumn === 3)).toMatchObject({ state: 'available' });
  });

  it('reports an occupied accessible seat as unavailable', () => {
    const cells = cellsOf(1, [seatId(1, 10)]);
    expect(cells.find((c) => c.kind === 'seat' && c.column === 10)).toMatchObject({ state: 'unavailable' });
  });
});
