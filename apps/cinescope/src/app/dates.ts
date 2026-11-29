const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Local midnight of the browser's current date. */
export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function weekdayName(date: Date): string {
  return WEEKDAY_NAMES[date.getDay()];
}

/** Formats a date as `YYYY-MM-DD`. */
export function toIsoDate(date: Date): string {
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parses a `YYYY-MM-DD` string into a local date; returns null for anything that is not a real calendar date. */
export function parseIsoDate(value: string | null): Date | null {
  if (value === null || !ISO_DATE_PATTERN.test(value)) {
    return null;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const isSameDate = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return isSameDate ? date : null;
}

/** The day to show for a `date` URL parameter: the parsed date when it is valid and not in the past, otherwise today. */
export function resolveSelectedDate(param: string | null, today: Date = startOfToday()): Date {
  const parsed = parseIsoDate(param);
  return parsed !== null && parsed >= today ? parsed : today;
}

/** Formats a screening as `<Weekday> <D> <Mon> <HH:mm>`, e.g. `Tuesday 15 Sep 16:00`. */
export function formatShowDate(isoDate: string, time: string): string {
  const date = parseIsoDate(isoDate);
  if (date === null) {
    throw new Error(`Invalid screening date: ${isoDate}`);
  }
  return `${weekdayName(date)} ${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${time}`;
}
