import { parseIso, showDate } from './dates';
import { ROWS, formatPrice, panelLines, toItems } from './seats';
import { validate } from '../pages/checkout';
import { emptyForm } from './booking.service';

describe('seat layout', () => {
  it('has 15 rows and 308 selectable elements', () => {
    expect(ROWS).toHaveLength(15);
    expect(ROWS.reduce((n, r) => n + r.cells.length, 0)).toBe(308);
    expect(ROWS[0].cells[0].column).toBe(5);
    expect(ROWS[10].cells[0].column).toBe(1);
  });

  it('prices items and builds the panel', () => {
    const items = toItems(['R15C2', 'R15C1', 'R12C3', 'R7C12', 'R7C11', 'R1C10']);
    expect(items.map((i) => i.price)).toEqual([25, 32, 32, 39, 89]);
    expect(formatPrice(121)).toBe('121.00 PLN');
    expect(panelLines(items).map((l) => l.text)).toEqual(['Row 1: 10', 'Row 7: 11, 12', 'Row 12: 3', 'Row 15: 1-2']);
  });
});

describe('dates', () => {
  it('parses and formats', () => {
    expect(parseIso('2026-02-30')).toBeNull();
    expect(parseIso('nope')).toBeNull();
    expect(showDate('2026-09-15', '16:00')).toBe('Tuesday 15 Sep 16:00');
  });
});

describe('checkout validation', () => {
  it('validates fields', () => {
    const ok = { firstName: 'An', lastName: 'Ko', email: 'a@b.c', confirmEmail: 'a@b.c', phone: '', terms: true };
    expect(Object.values(validate(ok)).every((m) => m === null)).toBe(true);
    const bad = validate({ ...emptyForm(), email: 'a@.com', confirmEmail: 'x', phone: '12345678a' });
    expect(bad.firstName).toBe('First name is required');
    expect(bad.email).toBe('Enter a valid email address');
    expect(bad.confirmEmail).toBe('Email addresses do not match');
    expect(bad.phone).toBe('Phone number must be exactly 9 digits');
    expect(bad.terms).toBe('You must accept the terms and conditions');
  });
});
