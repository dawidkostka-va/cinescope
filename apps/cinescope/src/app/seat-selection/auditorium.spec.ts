import { AuditoriumItem, buildAuditorium, seatId } from './auditorium';

const seatsOf = (items: AuditoriumItem[]) => items.filter((item) => item.kind === 'seat');
const couchesOf = (items: AuditoriumItem[]) => items.filter((item) => item.kind === 'couch');

describe('buildAuditorium', () => {
  it('has 15 rows numbered 1 to 15', () => {
    const rows = buildAuditorium([]);
    expect(rows.map((row) => row.number)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  });

  it('has 24 columns in rows 11 to 15 and columns 5 to 24 in rows 1 to 10', () => {
    const rows = buildAuditorium([]);
    for (const row of rows) {
      const columns = row.items.flatMap((item) => {
        if (item.kind === 'seat') return [item.column];
        if (item.kind === 'couch') return [item.columnStart, item.columnEnd];
        return [];
      });
      const expected =
        row.number <= 10
          ? Array.from({ length: 20 }, (_, i) => i + 5)
          : Array.from({ length: 24 }, (_, i) => i + 1);
      expect(columns).toEqual(expected);
    }
  });

  it('places both aisles in every row and no entrance gap besides rows 1 to 10', () => {
    for (const row of buildAuditorium([])) {
      expect(row.items.filter((item) => item.kind === 'aisle')).toHaveLength(2);
      expect(row.items.filter((item) => item.kind === 'entrance')).toHaveLength(row.number <= 10 ? 1 : 0);
    }
  });

  it('renders 200 seats in rows 1 to 10, 96 in rows 11 to 14 and 12 couches in row 15', () => {
    const rows = buildAuditorium([]);
    const seatCount = (from: number, to: number) =>
      rows
        .filter((row) => row.number >= from && row.number <= to)
        .reduce((sum, row) => sum + seatsOf(row.items).length, 0);
    expect(seatCount(1, 10)).toBe(200);
    expect(seatCount(11, 14)).toBe(96);
    expect(seatsOf(rows[14].items)).toHaveLength(0);
    expect(couchesOf(rows[14].items)).toHaveLength(12);
  });

  it('spans couches over adjacent column pairs 1-2 to 23-24 in row 15', () => {
    const couches = couchesOf(buildAuditorium([])[14].items);
    expect(couches.map((c) => [c.kind === 'couch' && c.columnStart, c.kind === 'couch' && c.columnEnd])).toEqual(
      Array.from({ length: 12 }, (_, i) => [i * 2 + 1, i * 2 + 2]),
    );
  });

  it('marks row 1 columns 10 to 15 as accessible', () => {
    const accessible = seatsOf(buildAuditorium([])[0].items).filter((s) => s.kind === 'seat' && s.state === 'accessible');
    expect(accessible.map((s) => s.kind === 'seat' && s.column)).toEqual([10, 11, 12, 13, 14, 15]);
  });

  it('marks occupied seats and couches as unavailable, including a couch with one occupied half', () => {
    const rows = buildAuditorium([seatId(1, 10), seatId(15, 6), seatId(3, 7)]);
    const row1 = seatsOf(rows[0].items).find((s) => s.kind === 'seat' && s.column === 10);
    expect(row1?.kind === 'seat' && row1.state).toBe('unavailable');
    const row3 = seatsOf(rows[2].items).find((s) => s.kind === 'seat' && s.column === 7);
    expect(row3?.kind === 'seat' && row3.state).toBe('unavailable');
    const couch = couchesOf(rows[14].items).find((c) => c.kind === 'couch' && c.columnStart === 5);
    expect(couch?.kind === 'couch' && couch.state).toBe('unavailable');
    const freeCouch = couchesOf(rows[14].items).find((c) => c.kind === 'couch' && c.columnStart === 1);
    expect(freeCouch?.kind === 'couch' && freeCouch.state).toBe('available');
  });

  it('marks selected seats as selected, and a couch only when both of its seats are selected', () => {
    const rows = buildAuditorium([], new Set([seatId(1, 10), seatId(15, 1), seatId(15, 2), seatId(15, 3)]));
    const row1 = seatsOf(rows[0].items).find((s) => s.kind === 'seat' && s.column === 10);
    expect(row1?.kind === 'seat' && row1.state).toBe('selected');
    const couches = couchesOf(rows[14].items);
    expect(couches[0].kind === 'couch' && couches[0].state).toBe('selected');
    expect(couches[1].kind === 'couch' && couches[1].state).toBe('available');
  });

  it('keeps an occupied seat unavailable even when it is in the selection', () => {
    const rows = buildAuditorium([seatId(1, 10)], new Set([seatId(1, 10)]));
    const row1 = seatsOf(rows[0].items).find((s) => s.kind === 'seat' && s.column === 10);
    expect(row1?.kind === 'seat' && row1.state).toBe('unavailable');
  });
});
