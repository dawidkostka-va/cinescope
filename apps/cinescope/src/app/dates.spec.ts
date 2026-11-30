import { addDays, formatShowDate, parseIsoDate, toIsoDate, weekdayName } from './dates';

describe('dates', () => {
  it('formats a local date as ISO', () => {
    expect(toIsoDate(new Date(2026, 8, 5))).toBe('2026-09-05');
  });

  it('parses valid ISO dates and rejects invalid ones', () => {
    expect(toIsoDate(parseIsoDate('2026-09-15') as Date)).toBe('2026-09-15');
    expect(parseIsoDate('2026-02-31')).toBeNull();
    expect(parseIsoDate('15.09.2026')).toBeNull();
    expect(parseIsoDate('2026-9-5')).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
  });

  it('adds days across month boundaries and names weekdays in English', () => {
    const tuesday = new Date(2026, 8, 15);
    expect(weekdayName(tuesday)).toBe('Tuesday');
    expect(toIsoDate(addDays(tuesday, 16))).toBe('2026-10-01');
  });

  it('formats a show date as weekday, day without leading zero, short month and time', () => {
    expect(formatShowDate('2026-09-15', '16:00')).toBe('Tuesday 15 Sep 16:00');
    expect(formatShowDate('2026-10-01', '09:05')).toBe('Thursday 1 Oct 09:05');
  });
});
