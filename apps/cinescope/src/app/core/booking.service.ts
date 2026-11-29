import { Injectable, computed, signal } from '@angular/core';
import { itemsFromSeatIds } from './seats';

export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

export interface Booking {
  screeningId: number | null;
  seats: string[];
  form: CheckoutValues;
  paid: boolean;
  email: string;
}

const STORAGE_KEY = 'cinescope.booking';

const emptyForm = (): CheckoutValues => ({
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
});

const emptyBooking = (screeningId: number | null = null): Booking => ({
  screeningId,
  seats: [],
  form: emptyForm(),
  paid: false,
  email: '',
});

function restore(): Booking {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') {
      return emptyBooking();
    }
    const form = { ...emptyForm(), ...(raw.form ?? {}) };
    return {
      screeningId: typeof raw.screeningId === 'number' ? raw.screeningId : null,
      seats: Array.isArray(raw.seats)
        ? raw.seats.filter((s: unknown) => typeof s === 'string')
        : [],
      form,
      paid: raw.paid === true,
      email: typeof raw.email === 'string' ? raw.email : '',
    };
  } catch {
    return emptyBooking();
  }
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly state = signal<Booking>(restore());

  readonly booking = this.state.asReadonly();
  readonly items = computed(() => itemsFromSeatIds(this.state().seats));
  readonly total = computed(() => this.items().reduce((sum, item) => sum + item.price, 0));

  startFor(screeningId: number): void {
    const current = this.state();
    if (current.screeningId !== screeningId || current.paid) {
      this.set(emptyBooking(screeningId));
    }
  }

  setSeats(seats: string[]): void {
    this.set({ ...this.state(), seats });
  }

  setForm(form: CheckoutValues): void {
    this.set({ ...this.state(), form });
  }

  markPaid(email: string): void {
    this.set({ ...this.state(), paid: true, email });
  }

  clear(): void {
    this.state.set(emptyBooking());
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable
    }
  }

  private set(booking: Booking): void {
    this.state.set(booking);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
    } catch {
      // storage unavailable
    }
  }
}
