import { Injectable, computed, signal } from '@angular/core';
import { Booking, BookingItem, CheckoutForm } from './models';
import { itemPrice, sortItems } from './util';

const STORAGE_KEY = 'cinescope.booking';

export const EMPTY_FORM: CheckoutForm = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

function load(): Booking | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Booking;
    if (typeof parsed?.screeningId !== 'number' || !Array.isArray(parsed.items)) return null;
    return { ...parsed, form: { ...EMPTY_FORM, ...parsed.form } };
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly state = signal<Booking | null>(load());

  readonly booking = this.state.asReadonly();
  readonly items = computed(() => sortItems(this.state()?.items ?? []));
  readonly total = computed(() => this.items().reduce((sum, item) => sum + itemPrice(item), 0));

  start(screeningId: number): void {
    this.set({ screeningId, items: [], form: { ...EMPTY_FORM }, paid: false, email: '' });
  }

  clear(): void {
    this.state.set(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable: the in-memory state is still cleared
    }
  }

  setItems(items: BookingItem[]): void {
    const current = this.state();
    if (current) this.set({ ...current, items: sortItems(items) });
  }

  setForm(form: CheckoutForm): void {
    const current = this.state();
    if (current) this.set({ ...current, form });
  }

  markPaid(email: string): void {
    const current = this.state();
    if (current) this.set({ ...current, paid: true, email });
  }

  private set(booking: Booking): void {
    this.state.set(booking);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
    } catch {
      // storage unavailable: keep the booking in memory only
    }
  }
}
