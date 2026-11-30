import { buildAuditorium, trackOfColumn } from './auditorium';

describe('buildAuditorium', () => {
  const rows = buildAuditorium(new Set());

  it('has 15 rows numbered 1 to 15', () => {
    expect(rows.map((row) => row.number)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  });

  it('has 200 seats in rows 1 to 10, 96 in rows 11 to 14 and 12 couches in row 15', () => {
    const seatsIn = (from: number, to: number) =>
      rows.filter((row) => row.number >= from && row.number <= to).reduce((sum, row) => sum + row.seats.length, 0);
    expect(seatsIn(1, 10)).toBe(200);
    expect(seatsIn(11, 14)).toBe(96);
    expect(rows[14].seats).toHaveLength(0);
    expect(rows[14].couches).toHaveLength(12);
  });

  it('starts rows 1 to 10 at column 5 and rows 11 to 14 at column 1', () => {
    expect(rows[0].seats[0].column).toBe(5);
    expect(rows[9].seats[0].column).toBe(5);
    expect(rows[10].seats[0].column).toBe(1);
  });

  it('places each column on the same grid track in every row', () => {
    for (const row of rows.slice(0, 14)) {
      for (const seat of row.seats) {
        expect(seat.track).toBe(trackOfColumn(seat.column));
      }
    }
  });

  it('marks row 1 columns 10 to 15 as accessible', () => {
    const accessible = rows[0].seats.filter((seat) => seat.state === 'accessible').map((seat) => seat.column);
    expect(accessible).toEqual([10, 11, 12, 13, 14, 15]);
  });

  it('builds couches over columns 1-2 to 23-24', () => {
    const couches = rows[14].couches.map((couch) => [couch.columnStart, couch.columnEnd]);
    expect(couches).toEqual(Array.from({ length: 12 }, (_, i) => [i * 2 + 1, i * 2 + 2]));
  });

  it('makes a couch unavailable when either of its seats is occupied', () => {
    const occupied = buildAuditorium(new Set(['R15C6']));
    const couch = occupied[14].couches.find((c) => c.columnStart === 5);
    expect(couch?.state).toBe('unavailable');
    expect(occupied[14].couches.filter((c) => c.state === 'available')).toHaveLength(11);
  });

  it('marks occupied seats unavailable, including accessible ones', () => {
    const occupied = buildAuditorium(new Set(['R1C10', 'R7C12']));
    expect(occupied[0].seats.find((s) => s.column === 10)?.state).toBe('unavailable');
    expect(occupied[6].seats.find((s) => s.column === 12)?.state).toBe('unavailable');
  });
});
