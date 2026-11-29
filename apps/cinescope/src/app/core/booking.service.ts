import { Injectable, computed, signal } from '@angular/core';
import { Booking, CheckoutValues } from './models';
import { parseSeatId, ticketsFromSeats, totalPrice } from './seats';

const STORAGE_KEY = 'cinescope.booking';

export const emptyForm = (): CheckoutValues => ({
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
    if (!raw) {
      return null;
    }
    const data = JSON.parse(raw) as Partial<Booking> | null;
    if (!data || typeof data.screeningId !== 'number' || !Array.isArray(data.seats)) {
      return null;
    }
    return {
      screeningId: data.screeningId,
      seats: data.seats.filter((seat): seat is string => typeof seat === 'string'),
      form: { ...emptyForm(), ...data.form },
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
  readonly tickets = computed(() => ticketsFromSeats(this.seats()));
  readonly total = computed(() => totalPrice(this.tickets()));

  isInProgressFor(screeningId: number): boolean {
    const booking = this.state();
    return !!booking && !booking.paid && booking.screeningId === screeningId;
  }

  start(screeningId: number): void {
    if (!this.isInProgressFor(screeningId)) {
      this.set({ screeningId, seats: [], form: emptyForm(), paid: false, email: null });
    }
  }

  setSeats(seats: string[]): void {
    const sorted = [...seats].sort((a, b) => {
      const x = parseSeatId(a);
      const y = parseSeatId(b);
      return x.row - y.row || x.column - y.column;
    });
    this.update({ seats: sorted });
  }

  setForm(form: CheckoutValues): void {
    this.update({ form: { ...form } });
  }

  markPaid(email: string): void {
    this.update({ paid: true, email });
  }

  clear(): void {
    this.set(null);
  }

  private update(patch: Partial<Booking>): void {
    const booking = this.state();
    if (booking) {
      this.set({ ...booking, ...patch });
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
      // storage unavailable: the booking then lives in memory only
    }
  }
}
