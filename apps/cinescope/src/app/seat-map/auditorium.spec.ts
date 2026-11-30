import { AuditoriumCell, buildAuditorium, seatId } from './auditorium';

function selectable(cells: AuditoriumCell[]): AuditoriumCell[] {
  return cells.filter((cell) => cell.kind === 'seat' || cell.kind === 'couch');
}

describe('buildAuditorium', () => {
  it('has 15 rows numbered 1 to 15', () => {
    const rows = buildAuditorium([]);
    expect(rows.map((row) => row.row)).toEqual(Array.from({ length: 15 }, (_, index) => index + 1));
  });

  it('has 308 selectable elements: 200 seats, 96 seats and 12 couches', () => {
    const rows = buildAuditorium([]);
    const counts = rows.map((row) => selectable(row.cells).length);
    expect(counts.slice(0, 10).reduce((sum, count) => sum + count, 0)).toBe(200);
    expect(counts.slice(10, 14).reduce((sum, count) => sum + count, 0)).toBe(96);
    expect(counts[14]).toBe(12);
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(308);
  });

  it('numbers columns globally and starts rows 1 to 10 at column 5', () => {
    const rows = buildAuditorium([]);
    const seatColumns = (row: number) =>
      rows[row - 1].cells.flatMap((cell) => (cell.kind === 'seat' ? [cell.column] : []));
    expect(seatColumns(1)[0]).toBe(5);
    expect(seatColumns(10)[0]).toBe(5);
    expect(seatColumns(11)[0]).toBe(1);
    expect(seatColumns(11).at(-1)).toBe(24);
  });

  it('marks row 1 columns 10 to 15 as accessible', () => {
    const accessible = buildAuditorium([])[0].cells.flatMap((cell) =>
      cell.kind === 'seat' && cell.state === 'accessible' ? [cell.column] : [],
    );
    expect(accessible).toEqual([10, 11, 12, 13, 14, 15]);
  });

  it('renders row 15 as 12 couches covering columns 1-2 through 23-24', () => {
    const couches = buildAuditorium([])[14].cells.flatMap((cell) =>
      cell.kind === 'couch' ? [[cell.start, cell.end]] : [],
    );
    expect(couches).toHaveLength(12);
    expect(couches[0]).toEqual([1, 2]);
    expect(couches[11]).toEqual([23, 24]);
  });

  it('renders two aisles in every row', () => {
    for (const row of buildAuditorium([])) {
      expect(row.cells.filter((cell) => cell.kind === 'aisle')).toHaveLength(2);
    }
  });

  it('marks a seat unavailable when occupied, and a couch when either half is occupied', () => {
    const rows = buildAuditorium([seatId(1, 10), seatId(15, 6)]);
    const seat = rows[0].cells.find((cell) => cell.kind === 'seat' && cell.column === 10);
    expect(seat).toEqual({ kind: 'seat', column: 10, state: 'unavailable' });
    const couch = rows[14].cells.find((cell) => cell.kind === 'couch' && cell.start === 5);
    expect(couch).toEqual({ kind: 'couch', start: 5, end: 6, state: 'unavailable' });
  });
});
