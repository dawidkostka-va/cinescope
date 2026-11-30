import { AuditoriumCell, buildAuditorium, columnTrack, CouchCell, SeatCell, seatId } from './auditorium';

function seatsOf(cells: AuditoriumCell[]): SeatCell[] {
  return cells.filter((cell): cell is SeatCell => cell.kind === 'seat');
}

function couchesOf(cells: AuditoriumCell[]): CouchCell[] {
  return cells.filter((cell): cell is CouchCell => cell.kind === 'couch');
}

describe('buildAuditorium', () => {
  const rows = buildAuditorium([]);

  it('has 15 rows numbered 1 to 15', () => {
    expect(rows.map((row) => row.row)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  });

  it('gives rows 1 to 10 columns 5 to 24 only, and rows 11 to 14 all 24 columns', () => {
    for (const row of rows.slice(0, 10)) {
      expect(seatsOf(row.cells).map((seat) => seat.column)).toEqual(
        Array.from({ length: 20 }, (_, i) => i + 5),
      );
    }
    for (const row of rows.slice(10, 14)) {
      expect(seatsOf(row.cells).map((seat) => seat.column)).toEqual(
        Array.from({ length: 24 }, (_, i) => i + 1),
      );
    }
  });

  it('renders row 15 as 12 couches over adjacent columns and no single seats', () => {
    const cells = rows[14].cells;
    expect(seatsOf(cells)).toEqual([]);
    expect(couchesOf(cells).map((couch) => [couch.columnStart, couch.columnEnd])).toEqual(
      Array.from({ length: 12 }, (_, i) => [i * 2 + 1, i * 2 + 2]),
    );
    expect(couchesOf(cells).every((couch) => couch.span === 2)).toBe(true);
  });

  it('has 308 selectable elements: 200 seats in rows 1–10, 96 in rows 11–14, 12 couches', () => {
    const all = rows.flatMap((row) => row.cells);
    expect(all.length).toBe(308);
    expect(all.filter((cell) => cell.row <= 10).length).toBe(200);
    expect(all.filter((cell) => cell.row >= 11 && cell.row <= 14).length).toBe(96);
    expect(couchesOf(all).length).toBe(12);
  });

  it('places seats on tracks that skip the aisles, so both aisles are gaps in every row', () => {
    expect(columnTrack(4)).toBe(5);
    expect(columnTrack(5)).toBe(7);
    expect(columnTrack(20)).toBe(22);
    expect(columnTrack(21)).toBe(24);
    expect(columnTrack(24)).toBe(27);

    for (const row of rows) {
      const tracks = row.cells.map((cell) => cell.track);
      expect(tracks).not.toContain(6);
      expect(tracks).not.toContain(23);
    }
  });

  it('gives every seat its own identifier', () => {
    expect(seatsOf(rows[6].cells)[0].id).toBe('R7C5');
    expect(seatId(15, 1)).toBe('R15C1');
  });

  it('marks row 1 columns 10 to 15 as accessible and nothing else', () => {
    const accessible = rows.flatMap((row) => seatsOf(row.cells)).filter((seat) => seat.state === 'accessible');
    expect(accessible.map((seat) => seat.id)).toEqual(['R1C10', 'R1C11', 'R1C12', 'R1C13', 'R1C14', 'R1C15']);
  });

  it('marks occupied seats unavailable', () => {
    const occupied = buildAuditorium(['R3C7', 'R1C10']);
    const seat = (row: number, column: number) => seatsOf(occupied[row - 1].cells).find((s) => s.column === column);

    expect(seat(3, 7)?.state).toBe('unavailable');
    expect(seat(1, 10)?.state).toBe('unavailable');
    expect(seat(3, 8)?.state).toBe('available');
  });

  it('marks a couch unavailable when either of its two seats is occupied', () => {
    // Couches in order: 1-2, 3-4, 5-6, 7-8, ...; R15C6 belongs to the couch 5-6.
    const couches = couchesOf(buildAuditorium(['R15C6'])[14].cells);

    expect(couches[2].columnStart).toBe(5);
    expect(couches[2].state).toBe('unavailable');
    expect(couches[3].columnStart).toBe(7);
    expect(couches[3].state).toBe('available');
  });
});
