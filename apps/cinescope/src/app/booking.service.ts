import { Injectable, signal } from '@angular/core';

export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

export interface Booking {
  screeningId: number;
  seats: string[];
  form: CheckoutValues;
  paid: boolean;
  email: string | null;
}

const STORAGE_KEY = 'cinescope.booking';

export const emptyForm = (): CheckoutValues => ({
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
});

function restore(): Booking | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    if (parsed && typeof parsed.screeningId === 'number' && Array.isArray(parsed.seats)) {
      return { ...parsed, form: { ...emptyForm(), ...parsed.form } };
    }
  } catch {
    // unreadable storage means no booking
  }
  return null;
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly state = signal<Booking | null>(restore());
  readonly booking = this.state.asReadonly();

  startFor(screeningId: number): void {
    const current = this.state();
    if (current && !current.paid && current.screeningId === screeningId) {
      return;
    }
    this.set({ screeningId, seats: [], form: emptyForm(), paid: false, email: null });
  }

  setSeats(seats: string[]): void {
    this.update({ seats });
  }

  setForm(form: CheckoutValues): void {
    this.update({ form });
  }

  markPaid(email: string): void {
    this.update({ paid: true, email });
  }

  clear(): void {
    this.set(null);
  }

  private update(patch: Partial<Booking>): void {
    const current = this.state();
    if (current) {
      this.set({ ...current, ...patch });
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
      // storage unavailable: keep the in-memory booking
    }
  }
}
