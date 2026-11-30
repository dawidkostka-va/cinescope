import { addDays, formatShowDate, parseIsoDate, resolveSelectedDate, toIsoDate } from './dates';

describe('dates', () => {
  it('formats the show date as weekday, day, month and time', () => {
    expect(formatShowDate('2026-09-15', '16:00')).toBe('Tuesday 15 Sep 16:00');
    expect(formatShowDate('2026-09-05', '09:30')).toBe('Saturday 5 Sep 09:30');
  });

  it('formats local dates as YYYY-MM-DD', () => {
    expect(toIsoDate(new Date(2026, 8, 5))).toBe('2026-09-05');
  });

  it('parses only real calendar dates', () => {
    expect(parseIsoDate('2026-09-15')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2026-9-15')).toBeNull();
    expect(parseIsoDate('not-a-date')).toBeNull();
  });

  it('adds days across month boundaries', () => {
    expect(toIsoDate(addDays(new Date(2026, 8, 29), 4))).toBe('2026-10-03');
  });

  it('selects the requested day when it is valid and not in the past', () => {
    expect(resolveSelectedDate('2026-09-20', '2026-09-15')).toBe('2026-09-20');
    expect(resolveSelectedDate('2026-09-15', '2026-09-15')).toBe('2026-09-15');
  });

  it('falls back to today for a missing, invalid or past date', () => {
    expect(resolveSelectedDate(null, '2026-09-15')).toBe('2026-09-15');
    expect(resolveSelectedDate('2026-13-01', '2026-09-15')).toBe('2026-09-15');
    expect(resolveSelectedDate('2026-09-14', '2026-09-15')).toBe('2026-09-15');
  });
});
