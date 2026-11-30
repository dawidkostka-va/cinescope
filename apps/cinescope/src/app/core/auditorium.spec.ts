import { AUDITORIUM_ROWS, AuditoriumItem, couchState, isAccessible, seatState } from './auditorium';

const items = (row: number): AuditoriumItem[] => AUDITORIUM_ROWS[row - 1].items;

describe('auditorium', () => {
  it('has 15 rows numbered 1 to 15', () => {
    expect(AUDITORIUM_ROWS.map((auditoriumRow) => auditoriumRow.row)).toEqual(
      Array.from({ length: 15 }, (_, index) => index + 1),
    );
  });

  it('has 308 selectable elements: 296 seats and 12 couches', () => {
    const selectable = AUDITORIUM_ROWS.flatMap((auditoriumRow) => auditoriumRow.items).filter(
      (item) => item.kind === 'seat' || item.kind === 'couch',
    );
    const seats = selectable.filter((item) => item.kind === 'seat');
    const couches = selectable.filter((item) => item.kind === 'couch');
    expect(seats.length).toBe(296);
    expect(couches.length).toBe(12);
    expect(selectable.length).toBe(308);
  });

  it('has 200 seats in rows 1 to 10, 96 in rows 11 to 14 and 12 couches in row 15', () => {
    const count = (row: number, kind: 'seat' | 'couch') =>
      items(row).filter((item) => item.kind === kind).length;
    const seatsIn = (from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, index) => count(from + index, 'seat')).reduce(
        (sum, value) => sum + value,
      );
    expect(seatsIn(1, 10)).toBe(200);
    expect(seatsIn(11, 14)).toBe(96);
    expect(count(15, 'seat')).toBe(0);
    expect(count(15, 'couch')).toBe(12);
  });

  it('numbers rows 1 to 10 from column 5 and rows 11 to 15 from column 1 to 24', () => {
    const columnsOf = (row: number) =>
      items(row).flatMap((item) => (item.kind === 'seat' ? [item.column] : []));
    expect(columnsOf(1)).toEqual(Array.from({ length: 20 }, (_, index) => index + 5));
    expect(columnsOf(11)).toEqual(Array.from({ length: 24 }, (_, index) => index + 1));
  });

  it('places the couches of row 15 as 1-2 up to 23-24', () => {
    const couches = items(15).flatMap((item) =>
      item.kind === 'couch' ? [[item.columnStart, item.columnEnd]] : [],
    );
    expect(couches).toEqual(
      Array.from({ length: 12 }, (_, index) => [index * 2 + 1, index * 2 + 2]),
    );
  });

  it('contains both aisles in every row', () => {
    for (let row = 1; row <= 15; row += 1) {
      expect(items(row).filter((item) => item.kind === 'aisle').length).toBe(2);
    }
  });

  it('has an entrance instead of columns 1 to 4 in rows 1 to 10 only', () => {
    for (let row = 1; row <= 10; row += 1) {
      expect(items(row).some((item) => item.kind === 'entrance')).toBe(true);
    }
    for (let row = 11; row <= 15; row += 1) {
      expect(items(row).some((item) => item.kind === 'entrance')).toBe(false);
    }
  });

  it('marks row 1, columns 10 to 15 as accessible', () => {
    const accessible = items(1).flatMap((item) =>
      item.kind === 'seat' && isAccessible(item.row, item.column) ? [item.column] : [],
    );
    expect(accessible).toEqual([10, 11, 12, 13, 14, 15]);
  });

  it('reports occupied seats as unavailable', () => {
    const occupied = new Set(['R3C7', 'R1C10']);
    expect(seatState(3, 7, occupied)).toBe('unavailable');
    expect(seatState(1, 10, occupied)).toBe('unavailable');
    expect(seatState(1, 11, occupied)).toBe('accessible');
    expect(seatState(3, 8, occupied)).toBe('available');
  });

  it('makes a couch unavailable when either of its seats is occupied', () => {
    expect(couchState(15, 5, 6, new Set(['R15C6']))).toBe('unavailable');
    expect(couchState(15, 5, 6, new Set(['R15C5']))).toBe('unavailable');
    expect(couchState(15, 5, 6, new Set(['R15C7']))).toBe('available');
  });
});
