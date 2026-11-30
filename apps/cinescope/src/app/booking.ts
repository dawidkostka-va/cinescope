import { inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

/** The values typed into the checkout form. */
export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

/** The booking in progress: a screening and the seats chosen for it. */
export interface Booking {
  screeningId: number;
  /** Seat identifiers; a couch contributes both of its identifiers. */
  seats: string[];
  /** Checkout values as last typed; absent until the customer types something. */
  checkout?: CheckoutValues;
  /** Email address of the customer once the booking is paid; absent while it is unpaid. */
  paidEmail?: string;
}

const STORAGE_KEY = 'cinescope.booking';

/** The booking saved in `sessionStorage`, or `null` when there is none or it cannot be read. */
function readStoredBooking(): Booking | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Booking) : null;
  } catch {
    return null;
  }
}

/** The booking in progress, kept in `sessionStorage` so that it survives a reload. */
@Injectable({ providedIn: 'root' })
export class BookingStore {
  private readonly state = signal<Booking | null>(readStoredBooking());

  /** The booking in progress, or `null`. */
  readonly booking = this.state.asReadonly();

  /**
   * Keeps the booking in progress when it belongs to `screeningId`; otherwise (no booking, another
   * screening or a paid booking) starts an empty one for it.
   */
  open(screeningId: number): void {
    const current = this.state();
    if (current?.screeningId !== screeningId || current.paidEmail !== undefined) {
      this.save({ screeningId, seats: [] });
    }
  }

  /** Replaces the seats of the booking in progress. */
  setSeats(seats: string[]): void {
    const current = this.state();
    if (current) {
      this.save({ ...current, seats });
    }
  }

  /** Replaces the checkout values of the booking in progress. */
  setCheckout(checkout: CheckoutValues): void {
    const current = this.state();
    if (current) {
      this.save({ ...current, checkout });
    }
  }

  /** Marks the booking in progress as paid, with the customer's email address. */
  markPaid(email: string): void {
    const current = this.state();
    if (current) {
      this.save({ ...current, paidEmail: email });
    }
  }

  /** Discards the booking in progress. */
  clear(): void {
    this.save(null);
  }

  private save(booking: Booking | null): void {
    this.state.set(booking);
    if (booking) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }
}

/**
 * Lets a route through only when the booking in progress is unpaid, belongs to the screening in
 * the URL and has at least one seat; otherwise redirects to `/`. Runs whenever the route is entered.
 */
export const bookingGuard: CanActivateFn = (route) => {
  const booking = inject(BookingStore).booking();
  const allowed =
    booking !== null &&
    booking.paidEmail === undefined &&
    booking.seats.length > 0 &&
    String(booking.screeningId) === route.paramMap.get('id');
  return allowed ? true : inject(Router).createUrlTree(['/']);
};

/** Lets the confirmation through only when the booking in progress has been paid; otherwise redirects to `/`. */
export const confirmationGuard: CanActivateFn = () => {
  const booking = inject(BookingStore).booking();
  return booking?.paidEmail !== undefined ? true : inject(Router).createUrlTree(['/']);
};
