import { computed, Injectable, signal } from '@angular/core';
import { Booking, CustomerForm } from './models';
import { itemsFromIds } from './seats';

const STORAGE_KEY = 'cinescope.booking';

export const emptyForm = (): CustomerForm => ({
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
    const data = JSON.parse(raw) as Partial<Booking>;
    if (typeof data.screeningId !== 'number' || !Array.isArray(data.seats)) return null;
    return {
      screeningId: data.screeningId,
      seats: data.seats.filter((s): s is string => typeof s === 'string'),
      form: { ...emptyForm(), ...(data.form ?? {}) },
      paid: data.paid === true,
      email: typeof data.email === 'string' ? data.email : '',
    };
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly state = signal<Booking | null>(load());

  readonly booking = this.state.asReadonly();
  readonly items = computed(() => itemsFromIds(this.state()?.seats ?? []));
  readonly total = computed(() => this.items().reduce((sum, item) => sum + item.price, 0));

  isInProgressFor(screeningId: number): boolean {
    const b = this.state();
    return !!b && !b.paid && b.screeningId === screeningId;
  }

  open(screeningId: number): void {
    if (this.isInProgressFor(screeningId)) return;
    this.set({ screeningId, seats: [], form: emptyForm(), paid: false, email: '' });
  }

  setSeats(seats: string[]): void {
    this.update((b) => ({ ...b, seats }));
  }

  setForm(form: CustomerForm): void {
    this.update((b) => ({ ...b, form }));
  }

  markPaid(email: string): void {
    this.update((b) => ({ ...b, paid: true, email }));
  }

  clear(): void {
    this.state.set(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable
    }
  }

  private update(fn: (b: Booking) => Booking): void {
    const current = this.state();
    if (current) this.set(fn(current));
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
