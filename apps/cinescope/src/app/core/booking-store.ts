import { Injectable, signal } from '@angular/core';
import { Booking, CheckoutValues, SeatItem } from './models';
import { sameSeat, sortSeats } from './seats';

const STORAGE_KEY = 'cinescope.booking';

export const emptyForm = (): CheckoutValues => ({
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
});

const newBooking = (screeningId: number): Booking => ({
  screeningId,
  seats: [],
  form: emptyForm(),
  paid: false,
  email: '',
});

function load(): Booking | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<Booking> | null;
    if (!parsed || typeof parsed.screeningId !== 'number' || !Array.isArray(parsed.seats)) {
      return null;
    }
    return {
      screeningId: parsed.screeningId,
      seats: parsed.seats,
      form: { ...emptyForm(), ...parsed.form },
      paid: parsed.paid === true,
      email: parsed.email ?? '',
    };
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class BookingStore {
  private readonly state = signal<Booking | null>(load());
  readonly booking = this.state.asReadonly();

  /** Keeps the booking in progress for this screening, otherwise starts a new empty one. */
  open(screeningId: number): void {
    const current = this.state();
    if (!current || current.paid || current.screeningId !== screeningId) {
      this.commit(newBooking(screeningId));
    }
  }

  toggleSeat(item: SeatItem): void {
    this.update((b) => {
      const selected = b.seats.some((s) => sameSeat(s, item));
      const seats = selected ? b.seats.filter((s) => !sameSeat(s, item)) : sortSeats([...b.seats, item]);
      return { ...b, seats };
    });
  }

  removeSeat(item: SeatItem): void {
    this.update((b) => ({ ...b, seats: b.seats.filter((s) => !sameSeat(s, item)) }));
  }

  setForm(form: CheckoutValues): void {
    this.update((b) => ({ ...b, form }));
  }

  markPaid(email: string): void {
    this.update((b) => ({ ...b, paid: true, email }));
  }

  clear(): void {
    this.commit(null);
  }

  private update(change: (booking: Booking) => Booking): void {
    const current = this.state();
    if (current) {
      this.commit(change(current));
    }
  }

  private commit(booking: Booking | null): void {
    this.state.set(booking);
    if (booking) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }
}
