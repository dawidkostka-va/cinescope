import { Injectable, computed, signal } from '@angular/core';
import { Booking, CheckoutForm } from './models';
import { BookingItem, toItems } from './seats';

const STORAGE_KEY = 'cinescope.booking';

export const emptyForm = (): CheckoutForm => ({
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
});

function load(): Booking | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Booking;
    if (typeof value?.screeningId !== 'number' || !Array.isArray(value.seats)) return null;
    return { ...value, form: { ...emptyForm(), ...value.form }, paid: !!value.paid, email: value.email ?? '' };
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly state = signal<Booking | null>(load());

  readonly booking = this.state.asReadonly();
  readonly items = computed<BookingItem[]>(() => toItems(this.state()?.seats ?? []));
  readonly seatCount = computed(() => this.state()?.seats.length ?? 0);
  readonly total = computed(() => this.items().reduce((sum, item) => sum + item.price, 0));

  private set(booking: Booking | null): void {
    this.state.set(booking);
    try {
      if (booking) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable: keep the in-memory booking
    }
  }

  isInProgressFor(screeningId: number): boolean {
    const b = this.state();
    return !!b && !b.paid && b.screeningId === screeningId;
  }

  startFor(screeningId: number): void {
    if (this.isInProgressFor(screeningId)) return;
    this.set({ screeningId, seats: [], form: emptyForm(), paid: false, email: '' });
  }

  setSeats(seats: string[]): void {
    const b = this.state();
    if (b) this.set({ ...b, seats });
  }

  removeItem(item: BookingItem): void {
    const b = this.state();
    if (b) this.set({ ...b, seats: b.seats.filter((id) => !item.ids.includes(id)) });
  }

  updateForm(form: CheckoutForm): void {
    const b = this.state();
    if (b) this.set({ ...b, form });
  }

  markPaid(email: string): void {
    const b = this.state();
    if (b) this.set({ ...b, paid: true, email });
  }

  clear(): void {
    this.set(null);
  }
}
