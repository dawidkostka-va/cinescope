import { computed, inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SeatUnit } from './selection';

/** The values typed into the checkout form (spec 7.1). */
export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

/** The booking in progress, or a paid booking (spec 3.1). */
export interface Booking {
  screeningId: number;
  seats: SeatUnit[];
  /** The checkout values, absent until the customer has typed something. */
  checkout?: CheckoutValues;
  /** The customer's email once the booking is paid; absent while it is in progress. */
  paidEmail?: string;
}

const STORAGE_KEY = 'cinescope.booking';

function readStoredBooking(): Booking | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<Booking>;
    return typeof parsed.screeningId === 'number' && Array.isArray(parsed.seats)
      ? (parsed as Booking)
      : null;
  } catch {
    return null;
  }
}

/** Holds the booking in progress and keeps it in `sessionStorage`, so it survives a reload. */
@Injectable({ providedIn: 'root' })
export class BookingStore {
  private readonly current = signal<Booking | null>(readStoredBooking());

  readonly booking = this.current.asReadonly();
  readonly seats = computed(() => this.current()?.seats ?? []);

  /**
   * Makes the booking in progress the one for the screening. An unpaid booking already held for
   * that screening is kept; any other booking (another screening, or paid) is discarded and
   * replaced by an empty one.
   */
  open(screeningId: number): void {
    const current = this.current();
    if (current?.screeningId === screeningId && current.paidEmail === undefined) {
      return;
    }
    this.write({ screeningId, seats: [] });
  }

  setSeats(seats: SeatUnit[]): void {
    const current = this.current();
    if (current !== null) {
      this.write({ ...current, seats });
    }
  }

  /** Keeps the checkout values as they are typed; ignored once the booking is paid. */
  setCheckout(checkout: CheckoutValues): void {
    const current = this.current();
    if (current !== null && current.paidEmail === undefined) {
      this.write({ ...current, checkout });
    }
  }

  /** Marks the booking as paid, with the customer's email address (spec 7.2). */
  markPaid(email: string): void {
    const current = this.current();
    if (current !== null) {
      this.write({ ...current, paidEmail: email });
    }
  }

  clear(): void {
    this.current.set(null);
    sessionStorage.removeItem(STORAGE_KEY);
  }

  private write(booking: Booking): void {
    this.current.set(booking);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
  }
}

/**
 * Lets a route be entered only with an unpaid booking that belongs to the screening in the URL
 * and has at least one seat; otherwise redirects to `/` (spec 3.1). Checked on every entry,
 * reloads included.
 */
export const bookingInProgressGuard: CanActivateFn = (route) => {
  const booking = inject(BookingStore).booking();
  const screeningId = Number(route.paramMap.get('id'));
  if (
    booking !== null &&
    booking.screeningId === screeningId &&
    booking.seats.length > 0 &&
    booking.paidEmail === undefined
  ) {
    return true;
  }
  return inject(Router).createUrlTree(['/']);
};

/**
 * Lets the confirmation be entered only with a paid booking; otherwise redirects to `/`
 * (spec 3.1). Checked on every entry, reloads included.
 */
export const bookingPaidGuard: CanActivateFn = () => {
  const booking = inject(BookingStore).booking();
  if (booking !== null && booking.paidEmail !== undefined) {
    return true;
  }
  return inject(Router).createUrlTree(['/']);
};
