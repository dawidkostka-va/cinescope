import { Injectable, computed, signal } from '@angular/core';
import { Booking, CheckoutForm } from './models';
import { BookingItem, itemKey, itemsFromSeatIds, seatCount } from './seats';

const STORAGE_KEY = 'cinescope.booking';

export const emptyForm = (): CheckoutForm => ({
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
});

function loadBooking(): Booking | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (typeof data?.screeningId !== 'number' || !Array.isArray(data.seats)) return null;
    return {
      screeningId: data.screeningId,
      seats: data.seats.filter((s: unknown) => typeof s === 'string'),
      form: { ...emptyForm(), ...(data.form ?? {}) },
      paid: data.paid === true,
      paidEmail: typeof data.paidEmail === 'string' ? data.paidEmail : null,
    };
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly state = signal<Booking | null>(loadBooking());

  readonly booking = this.state.asReadonly();
  readonly items = computed<BookingItem[]>(() => itemsFromSeatIds(this.state()?.seats ?? []));
  readonly seatCount = computed(() => seatCount(this.items()));
  readonly totalPrice = computed(() => this.items().reduce((sum, item) => sum + item.price, 0));

  startFor(screeningId: number): void {
    const current = this.state();
    if (current && !current.paid && current.screeningId === screeningId) return;
    this.set({ screeningId, seats: [], form: emptyForm(), paid: false, paidEmail: null });
  }

  toggle(item: BookingItem): void {
    const current = this.state();
    if (!current) return;
    const selected = this.items().some(
      (i) => itemKey(i.row, i.columnStart) === itemKey(item.row, item.columnStart),
    );
    const seats = selected
      ? current.seats.filter((id) => !item.ids.includes(id))
      : [...current.seats, ...item.ids];
    this.set({ ...current, seats });
  }

  remove(item: BookingItem): void {
    const current = this.state();
    if (!current) return;
    this.set({ ...current, seats: current.seats.filter((id) => !item.ids.includes(id)) });
  }

  updateForm(form: CheckoutForm): void {
    const current = this.state();
    if (!current) return;
    this.set({ ...current, form });
  }

  markPaid(email: string): void {
    const current = this.state();
    if (!current) return;
    this.set({ ...current, paid: true, paidEmail: email });
  }

  clear(): void {
    this.set(null);
  }

  private set(booking: Booking | null): void {
    this.state.set(booking);
    try {
      if (booking) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable: keep the in-memory booking only
    }
  }
}
