import { buildAuditorium, seatId } from './auditorium';

describe('buildAuditorium', () => {
  const rows = buildAuditorium([]);
  const units = rows.flatMap((row) => row.units);

  it('has 15 rows numbered 1 to 15', () => {
    expect(rows.map((row) => row.number)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  });

  it('starts rows 1 to 10 at column 5 and gives rows 11 to 15 all 24 columns', () => {
    for (const row of rows.slice(0, 10)) {
      const seats = row.units.filter((unit) => !unit.couch);
      expect(seats.map((unit) => unit.columnStart)).toEqual(
        Array.from({ length: 20 }, (_, i) => i + 5),
      );
    }
    for (const row of rows.slice(10, 14)) {
      expect(row.units.map((unit) => unit.columnStart)).toEqual(
        Array.from({ length: 24 }, (_, i) => i + 1),
      );
    }
  });

  it('renders row 15 as 12 couches over columns 1-2 up to 23-24', () => {
    const couches = rows[14].units;
    expect(couches.every((unit) => unit.couch)).toBe(true);
    expect(couches.map((unit) => [unit.columnStart, unit.columnEnd])).toEqual(
      Array.from({ length: 12 }, (_, i) => [i * 2 + 1, i * 2 + 2]),
    );
    // A couch spans the grid tracks of both of its columns.
    expect(couches[0].gridColumn).toBe('2 / 4');
    expect(couches[11].gridColumn).toBe('26 / 28');
  });

  it('counts 308 selectable elements: 200 + 96 seats and 12 couches', () => {
    expect(units.length).toBe(308);
    expect(units.filter((unit) => unit.couch).length).toBe(12);
    expect(units.filter((unit) => !unit.couch && unit.row <= 10).length).toBe(200);
    expect(units.filter((unit) => !unit.couch && unit.row >= 11).length).toBe(96);
  });

  it('marks row 1 columns 10 to 15 as accessible and nothing else', () => {
    const accessible = units.filter((unit) => unit.state === 'accessible');
    expect(accessible.map((unit) => [unit.row, unit.columnStart])).toEqual(
      [10, 11, 12, 13, 14, 15].map((column) => [1, column]),
    );
    expect(units.some((unit) => unit.couch && unit.state === 'accessible')).toBe(false);
  });

  it('marks occupied seats unavailable, and a couch when either seat is occupied', () => {
    const occupied = buildAuditorium([seatId(1, 10), seatId(15, 6), seatId(3, 7)]);
    const all = occupied.flatMap((row) => row.units);
    expect(all.find((u) => !u.couch && u.row === 1 && u.columnStart === 10)?.state).toBe(
      'unavailable',
    );
    expect(all.find((u) => u.couch && u.row === 15 && u.columnStart === 5)?.state).toBe(
      'unavailable',
    );
    expect(all.find((u) => u.couch && u.row === 15 && u.columnStart === 3)?.state).toBe(
      'available',
    );
    expect(all.find((u) => !u.couch && u.row === 3 && u.columnStart === 7)?.state).toBe(
      'unavailable',
    );
  });

  it('places seats so that aisles sit between columns 4/5 and 20/21 in every row', () => {
    const placed = (column: number) =>
      units.find((u) => !u.couch && u.row === 11 && u.columnStart === column)?.gridColumn;
    expect(placed(4)).toBe('5 / 6');
    expect(placed(5)).toBe('7 / 8');
    expect(placed(20)).toBe('22 / 23');
    expect(placed(21)).toBe('24 / 25');
    expect(placed(24)).toBe('27 / 28');
  });
});
