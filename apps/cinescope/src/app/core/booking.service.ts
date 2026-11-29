import { Injectable, computed, signal } from '@angular/core';
import { BookingItem, MAX_SEATS, itemsFromSeats } from './seats';

export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

export interface BookingState {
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

const emptyState = (screeningId: number | null = null): BookingState => ({
  screeningId,
  seats: [],
  form: emptyForm(),
  paid: false,
  email: '',
});

function load(): BookingState {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    if (raw && typeof raw === 'object') {
      return {
        screeningId: typeof raw.screeningId === 'number' ? raw.screeningId : null,
        seats: Array.isArray(raw.seats) ? raw.seats.map(String) : [],
        form: { ...emptyForm(), ...(raw.form ?? {}) },
        paid: raw.paid === true,
        email: typeof raw.email === 'string' ? raw.email : '',
      };
    }
  } catch {
    // fall through to an empty booking
  }
  return emptyState();
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly _state = signal<BookingState>(load());

  readonly state = this._state.asReadonly();
  readonly items = computed(() => itemsFromSeats(this._state().seats));
  readonly total = computed(() => this.items().reduce((sum, i) => sum + i.price, 0));

  private set(state: BookingState): void {
    this._state.set(state);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage unavailable: keep the in-memory booking
    }
  }

  start(screeningId: number): void {
    this.set(emptyState(screeningId));
  }

  clear(): void {
    this._state.set(emptyState());
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  /** Toggles the given seat identifiers as one unit. Returns false when the seat limit blocks it. */
  toggle(ids: string[]): boolean {
    const s = this._state();
    if (ids.every((id) => s.seats.includes(id))) {
      this.set({ ...s, seats: s.seats.filter((id) => !ids.includes(id)) });
      return true;
    }
    if (s.seats.length + ids.length > MAX_SEATS) return false;
    this.set({ ...s, seats: [...s.seats, ...ids] });
    return true;
  }

  remove(item: BookingItem): void {
    const s = this._state();
    this.set({ ...s, seats: s.seats.filter((id) => !item.ids.includes(id)) });
  }

  setForm(form: CheckoutValues): void {
    this.set({ ...this._state(), form });
  }

  markPaid(email: string): void {
    this.set({ ...this._state(), paid: true, email });
  }
}
