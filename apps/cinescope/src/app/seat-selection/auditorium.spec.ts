import {
  AuditoriumCell,
  COLUMN_COUNT,
  ROW_COUNT,
  buildAuditorium,
  cellLabel,
  cellSeatIds,
  seatId,
  trackOf,
} from './auditorium';

function cellsOf(rowNumber: number, occupied: string[] = []) {
  const row = buildAuditorium(new Set(occupied))[rowNumber - 1];
  return row.cells;
}

function seatsOf(cells: AuditoriumCell[]) {
  return cells.flatMap((cell) => (cell.kind === 'seat' ? [cell] : []));
}

describe('auditorium', () => {
  it('has 15 rows numbered 1 to 15', () => {
    const rows = buildAuditorium(new Set());
    expect(rows.map((row) => row.number)).toEqual(Array.from({ length: ROW_COUNT }, (_, index) => index + 1));
  });

  it('has 200 seats in rows 1 to 10 starting at column 5, 96 seats in rows 11 to 14, and 12 couches in row 15', () => {
    const rows = buildAuditorium(new Set());
    const seats = rows.flatMap((row) => seatsOf(row.cells));
    const couches = rows.flatMap((row) => row.cells.filter((cell) => cell.kind === 'couch'));

    expect(seats.filter((seat) => seat.row <= 10)).toHaveLength(200);
    expect(seats.filter((seat) => seat.row <= 10).every((seat) => seat.column >= 5)).toBe(true);
    expect(seats.filter((seat) => seat.row >= 11 && seat.row <= 14)).toHaveLength(96);
    expect(seats.filter((seat) => seat.row === 15)).toHaveLength(0);
    expect(couches).toHaveLength(12);
    expect(seats.length + couches.length).toBe(308);
  });

  it('numbers columns globally, so a column sits on the same track in every row', () => {
    expect(trackOf(4)).toBe(5);
    expect(trackOf(5)).toBe(7);
    expect(trackOf(20)).toBe(22);
    expect(trackOf(21)).toBe(24);
    for (const row of buildAuditorium(new Set())) {
      for (const seat of seatsOf(row.cells)) {
        expect(seat.track).toBe(trackOf(seat.column));
      }
    }
  });

  it('has both aisles in every row and no seat or couch in them', () => {
    for (const row of buildAuditorium(new Set())) {
      const aisles = row.cells.filter((cell) => cell.kind === 'aisle');
      expect(aisles.map((aisle) => aisle.track)).toEqual([6, 23]);
    }
  });

  it('marks row 1 columns 10 to 15 as accessible', () => {
    const accessible = seatsOf(cellsOf(1)).filter((seat) => seat.state === 'accessible');
    expect(accessible.map((seat) => seat.column)).toEqual([10, 11, 12, 13, 14, 15]);
    expect(seatsOf(cellsOf(2)).some((seat) => seat.state === 'accessible')).toBe(false);
  });

  it('builds row 15 as couches 1-2 to 23-24', () => {
    const couches = cellsOf(15).flatMap((cell) => (cell.kind === 'couch' ? [cell] : []));
    expect(couches.map((couch) => [couch.start, couch.end])).toEqual(
      Array.from({ length: COLUMN_COUNT / 2 }, (_, index) => [index * 2 + 1, index * 2 + 2]),
    );
  });

  it('marks occupied seats unavailable, including accessible ones', () => {
    const occupied = [seatId(3, 7), seatId(1, 10)];
    const seat = seatsOf(cellsOf(3, occupied)).find((cell) => cell.column === 7);
    const accessible = seatsOf(cellsOf(1, occupied)).find((cell) => cell.column === 10);
    expect(seat?.state).toBe('unavailable');
    expect(accessible?.state).toBe('unavailable');
  });

  it('marks a couch unavailable when either of its seats is occupied', () => {
    const couches = cellsOf(15, [seatId(15, 6)]).flatMap((cell) => (cell.kind === 'couch' ? [cell] : []));
    expect(couches.find((couch) => couch.start === 5)?.state).toBe('unavailable');
    expect(couches.find((couch) => couch.start === 3)?.state).toBe('available');
  });

  it('marks selected seats and couches as selected, and occupied ones stay unavailable', () => {
    const rows = buildAuditorium(new Set([seatId(3, 7)]), new Set([seatId(3, 8), seatId(15, 3), seatId(15, 4), seatId(3, 7)]));
    const seats = seatsOf(rows[2].cells);
    expect(seats.find((seat) => seat.column === 8)?.state).toBe('selected');
    expect(seats.find((seat) => seat.column === 7)?.state).toBe('unavailable');
    const couches = rows[14].cells.flatMap((cell) => (cell.kind === 'couch' ? [cell] : []));
    expect(couches.find((couch) => couch.start === 3)?.state).toBe('selected');
    expect(couches.find((couch) => couch.start === 5)?.state).toBe('available');
  });

  it('lists the seat identifiers of a cell, a couch contributing both of its seats', () => {
    const cells = cellsOf(15);
    const couch = cells.find((cell) => cell.kind === 'couch');
    const seat = seatsOf(cellsOf(7)).find((cell) => cell.column === 12);
    expect(couch && cellSeatIds(couch)).toEqual([seatId(15, 1), seatId(15, 2)]);
    expect(seat && cellSeatIds(seat)).toEqual([seatId(7, 12)]);
    expect(couch && cellLabel(couch)).toBe('1-2');
    expect(seat && cellLabel(seat)).toBe('12');
  });
});
