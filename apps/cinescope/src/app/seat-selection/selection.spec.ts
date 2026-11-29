import { AuditoriumRow, buildAuditorium, CouchCell, SeatCell } from './auditorium';
import { columnLabelOf, isSelected, seatIdsOf } from './selection';

function rowOf(row: number): AuditoriumRow {
  const found = buildAuditorium(new Set()).find((r) => r.row === row);
  if (!found) {
    throw new Error(`no row ${row}`);
  }
  return found;
}

function seatAt(row: number, column: number): SeatCell {
  const found = rowOf(row).cells.find((c): c is SeatCell => c.kind === 'seat' && c.column === column);
  if (!found) {
    throw new Error(`no seat at row ${row}, column ${column}`);
  }
  return found;
}

function couchAt(row: number, startColumn: number): CouchCell {
  const found = rowOf(row).cells.find((c): c is CouchCell => c.kind === 'couch' && c.startColumn === startColumn);
  if (!found) {
    throw new Error(`no couch at row ${row}, column ${startColumn}`);
  }
  return found;
}

describe('selection helpers', () => {
  it('a seat has one identifier, a couch has both of its identifiers', () => {
    expect(seatIdsOf(seatAt(7, 12))).toEqual(['R7C12']);
    expect(seatIdsOf(couchAt(15, 3))).toEqual(['R15C3', 'R15C4']);
  });

  it('describes a seat by its column and a couch by its two columns', () => {
    expect(columnLabelOf(seatAt(7, 12))).toBe('12');
    expect(columnLabelOf(couchAt(15, 3))).toBe('3-4');
  });

  it('a couch is selected only when both of its identifiers are selected', () => {
    const couch = couchAt(15, 3);
    expect(isSelected(couch, new Set(['R15C3']))).toBe(false);
    expect(isSelected(couch, new Set(['R15C3', 'R15C4']))).toBe(true);
  });
});
