import { BookingItem, CheckoutForm } from './models';

export const MAX_SEATS = 10;
export const COUCH_ROW = 15;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function toIso(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseIso(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function weekdayName(date: Date): string {
  return WEEKDAYS[date.getDay()];
}

export function showDate(isoDate: string, time: string): string {
  const date = parseIso(isoDate);
  if (!date) return `${isoDate} ${time}`;
  return `${weekdayName(date)} ${date.getDate()} ${MONTHS[date.getMonth()]} ${time}`;
}

export function formatPrice(value: number): string {
  return `${value.toFixed(2)} PLN`;
}

export function itemSize(item: BookingItem): number {
  return item.end - item.start + 1;
}

export function itemPrice(item: BookingItem): number {
  if (item.row === COUCH_ROW) return 89;
  if (item.row <= 5) return 25;
  if (item.row <= 10) return 32;
  return 39;
}

export function itemSeatText(item: BookingItem): string {
  return item.start === item.end ? `${item.start}` : `${item.start}-${item.end}`;
}

export function sortItems(items: BookingItem[]): BookingItem[] {
  return [...items].sort((a, b) => a.row - b.row || a.start - b.start);
}

export function itemSeatIds(item: BookingItem): string[] {
  const ids: string[] = [];
  for (let c = item.start; c <= item.end; c++) ids.push(`R${item.row}C${c}`);
  return ids;
}

export type FieldName = keyof CheckoutForm;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function fieldError(field: FieldName, form: CheckoutForm): string | null {
  switch (field) {
    case 'firstName':
      if (form.firstName === '') return 'First name is required';
      return form.firstName.length < 2 ? 'First name must be at least 2 characters' : null;
    case 'lastName':
      if (form.lastName === '') return 'Last name is required';
      return form.lastName.length < 2 ? 'Last name must be at least 2 characters' : null;
    case 'email':
      if (form.email === '') return 'Email is required';
      return EMAIL.test(form.email) ? null : 'Enter a valid email address';
    case 'confirmEmail':
      if (form.confirmEmail === '') return 'Confirm email is required';
      return form.confirmEmail === form.email ? null : 'Email addresses do not match';
    case 'phone':
      if (form.phone === '') return null;
      return /^\d{9}$/.test(form.phone) ? null : 'Phone number must be exactly 9 digits';
    case 'terms':
      return form.terms ? null : 'You must accept the terms and conditions';
  }
}
