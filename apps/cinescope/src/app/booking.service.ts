import { Injectable, computed, signal } from '@angular/core';
import { Booking, CheckoutForm } from './models';
import { itemsFromSeats, totalPrice } from './seating';

const STORAGE_KEY = 'cinescope.booking';

export function emptyForm(): CheckoutForm {
  return { firstName: '', lastName: '', email: '', confirmEmail: '', phone: '', terms: false };
}

function load(): Booking | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const data = JSON.parse(raw) as Partial<Booking>;
    if (typeof data.screeningId !== 'number' || !Array.isArray(data.seats)) {
      return null;
    }
    return {
      screeningId: data.screeningId,
      seats: data.seats.filter((s): s is string => typeof s === 'string'),
      form: { ...emptyForm(), ...(data.form ?? {}) },
      paid: data.paid === true,
      email: typeof data.email === 'string' ? data.email : null,
    };
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly state = signal<Booking | null>(load());

  readonly booking = this.state.asReadonly();
  readonly seats = computed(() => this.state()?.seats ?? []);
  readonly items = computed(() => itemsFromSeats(this.seats()));
  readonly total = computed(() => totalPrice(this.seats()));

  start(screeningId: number): void {
    this.set({ screeningId, seats: [], form: emptyForm(), paid: false, email: null });
  }

  clear(): void {
    this.set(null);
  }

  setSeats(seats: string[]): void {
    this.update((b) => ({ ...b, seats }));
  }

  updateForm(form: CheckoutForm): void {
    this.update((b) => ({ ...b, form }));
  }

  markPaid(email: string): void {
    this.update((b) => ({ ...b, paid: true, email }));
  }

  private update(fn: (booking: Booking) => Booking): void {
    const current = this.state();
    if (current) {
      this.set(fn(current));
    }
  }

  private set(booking: Booking | null): void {
    this.state.set(booking);
    try {
      if (booking) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // storage unavailable: keep the in-memory booking only
    }
  }
}
