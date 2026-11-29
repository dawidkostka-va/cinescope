import { buildRows, describeSelection, formatPrice, toItems, totalOf } from './seating';

describe('seating', () => {
  it('builds the auditorium geometry', () => {
    const rows = buildRows();
    const selectable = rows.flatMap((r) => r.cells).filter((c) => c.kind === 'seat' || c.kind === 'couch');
    expect(rows).toHaveLength(15);
    expect(selectable).toHaveLength(308);
    expect(selectable.filter((c) => c.kind === 'couch')).toHaveLength(12);
    expect(selectable.filter((c) => c.accessible)).toHaveLength(6);
    expect(rows.every((r) => r.cells.filter((c) => c.kind === 'aisle').length === 2)).toBe(true);
    expect(rows[0].cells.filter((c) => c.kind === 'seat')[0].start).toBe(5);
    expect(rows[10].cells.filter((c) => c.kind === 'seat')[0].start).toBe(1);
  });

  it('prices and describes a selection', () => {
    const items = toItems(['R15C2', 'R15C1', 'R7C12', 'R7C11', 'R1C10']);
    expect(items.map((i) => i.price)).toEqual([25, 32, 32, 89]);
    expect(formatPrice(totalOf(items))).toBe('178.00 PLN');
    expect(describeSelection(items).map((l) => l.text)).toEqual(['Row 1: 10', 'Row 7: 11, 12', 'Row 15: 1-2']);
  });
});
