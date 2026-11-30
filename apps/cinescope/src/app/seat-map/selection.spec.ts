import { AuditoriumCell, buildAuditorium } from './auditorium';
import { Selection, SelectableCell, SelectedChoice, seatCount, selectionKey, summarizeSelection } from './selection';

function cellAt(row: number, predicate: (cell: AuditoriumCell) => boolean): SelectableCell {
  const cell = buildAuditorium([])[row - 1].cells.find(predicate);
  if (!cell || (cell.kind !== 'seat' && cell.kind !== 'couch')) {
    throw new Error(`No selectable cell in row ${row}`);
  }
  return cell;
}

const seat = (row: number, column: number) =>
  cellAt(row, (cell) => cell.kind === 'seat' && cell.column === column);
const couch = (row: number, start: number) =>
  cellAt(row, (cell) => cell.kind === 'couch' && cell.start === start);

function selectionOf(...choices: SelectedChoice[]): Selection {
  return new Map(choices.map((choice) => [selectionKey(choice.row, choice.cell), choice]));
}

describe('selection', () => {
  it('counts a couch as two seats', () => {
    const selection = selectionOf({ row: 7, cell: seat(7, 11) }, { row: 15, cell: couch(15, 1) });
    expect(seatCount(selection)).toBe(3);
  });

  it('summarizes nothing as zero seats and no rows', () => {
    expect(summarizeSelection(new Map())).toEqual({ count: 0, rows: [] });
  });

  it('lists rows ascending and seats ascending within a row, with couches as a-b', () => {
    const selection = selectionOf(
      { row: 15, cell: couch(15, 1) },
      { row: 7, cell: seat(7, 12) },
      { row: 7, cell: seat(7, 11) },
      { row: 2, cell: seat(2, 5) },
    );
    expect(summarizeSelection(selection)).toEqual({
      count: 5,
      rows: [
        { row: 2, seats: '5' },
        { row: 7, seats: '11, 12' },
        { row: 15, seats: '1-2' },
      ],
    });
  });

  it('keys a seat and a couch by their first seat identifier', () => {
    expect(selectionKey(7, seat(7, 11))).toBe('R7C11');
    expect(selectionKey(15, couch(15, 3))).toBe('R15C3');
  });
});
