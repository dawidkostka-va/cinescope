import { formatShowDate, parseIsoDate, toIsoDate, weekdayName } from './dates';

describe('dates', () => {
  it('parses valid ISO dates to local midnight', () => {
    const parsed = parseIsoDate('2026-09-15');
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(8);
    expect(parsed?.getDate()).toBe(15);
    expect(parsed?.getHours()).toBe(0);
  });

  it('rejects malformed and impossible dates', () => {
    for (const value of [null, '', '2026-9-15', '15-09-2026', '2026-02-30', '2026-13-01', 'abc']) {
      expect(parseIsoDate(value)).toBeNull();
    }
  });

  it('formats ISO dates and weekday names', () => {
    const date = parseIsoDate('2026-09-15');
    if (!date) {
      throw new Error('expected a valid date');
    }
    expect(toIsoDate(date)).toBe('2026-09-15');
    expect(weekdayName(date)).toBe('Tuesday');
  });

  it('formats show dates as `<Weekday> <D> <Mon> <HH:mm>`', () => {
    expect(formatShowDate('2026-09-15', '16:00')).toBe('Tuesday 15 Sep 16:00');
    expect(formatShowDate('2026-12-01', '09:30')).toBe('Tuesday 1 Dec 09:30');
  });
});
