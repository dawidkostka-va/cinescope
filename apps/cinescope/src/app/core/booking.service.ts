import { Injectable, signal } from '@angular/core';
import { BookedItem, Booking, CheckoutValues } from './models';
import { compareItems } from './seating';

const STORAGE_KEY = 'cinescope.booking';

export const EMPTY_FORM: CheckoutValues = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

const emptyBooking = (screeningId: number): Booking => ({
  screeningId,
  items: [],
  form: { ...EMPTY_FORM },
  paid: false,
  email: '',
});

function load(): Booking | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    if (parsed && typeof parsed.screeningId === 'number' && Array.isArray(parsed.items)) {
      return { ...emptyBooking(parsed.screeningId), ...parsed, form: { ...EMPTY_FORM, ...parsed.form } };
    }
  } catch {
    // unreadable storage means no booking
  }
  return null;
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly state = signal<Booking | null>(load());
  readonly booking = this.state.asReadonly();

  private set(booking: Booking | null): void {
    this.state.set(booking);
    try {
      if (booking) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // storage unavailable: keep the in-memory booking
    }
  }

  /** Keeps the unpaid booking of this screening, otherwise starts a new empty one. */
  start(screeningId: number): void {
    const current = this.state();
    if (current && !current.paid && current.screeningId === screeningId) {
      return;
    }
    this.set(emptyBooking(screeningId));
  }

  /** True when an unpaid booking of this screening holds at least one item. */
  isInProgress(screeningId: number): boolean {
    const current = this.state();
    return !!current && !current.paid && current.screeningId === screeningId && current.items.length > 0;
  }

  isPaid(): boolean {
    return !!this.state()?.paid;
  }

  setItems(items: BookedItem[]): void {
    const current = this.state();
    if (current) {
      this.set({ ...current, items: [...items].sort(compareItems) });
    }
  }

  setForm(form: CheckoutValues): void {
    const current = this.state();
    if (current) {
      this.set({ ...current, form });
    }
  }

  markPaid(email: string): void {
    const current = this.state();
    if (current) {
      this.set({ ...current, paid: true, email });
    }
  }

  clear(): void {
    this.set(null);
  }
}
