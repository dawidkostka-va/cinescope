import { inject, Injectable } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { CheckoutValues } from './checkout/checkout-form';

/** The booking in progress (section 3.1), kept in `sessionStorage`. */
export interface Booking {
  screeningId: number;
  /** Identifiers of the selected seats; a couch contributes both of its identifiers. */
  seats: string[];
  /** Values typed into the checkout form; absent until the form has been typed in. */
  checkout?: CheckoutValues;
  /** Email address of the customer, set once the booking is paid. */
  paidEmail?: string;
}

const STORAGE_KEY = 'cinescope.booking';

@Injectable({ providedIn: 'root' })
export class BookingStore {
  /** The stored booking, or `null` when there is none or the stored value is not a booking. */
  read(): Booking | null {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      return isBooking(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  write(booking: Booking): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
  }

  /** Changes some fields of the stored booking and keeps the others. Does nothing without a booking. */
  update(changes: Partial<Booking>): void {
    const current = this.read();
    if (current !== null) {
      this.write({ ...current, ...changes });
    }
  }

  clear(): void {
    sessionStorage.removeItem(STORAGE_KEY);
  }
}

function isBooking(value: unknown): value is Booking {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { screeningId, seats, checkout, paidEmail } = value as Record<string, unknown>;
  return (
    typeof screeningId === 'number' &&
    Array.isArray(seats) &&
    seats.every((seat) => typeof seat === 'string') &&
    (checkout === undefined || isCheckoutValues(checkout)) &&
    (paidEmail === undefined || typeof paidEmail === 'string')
  );
}

function isCheckoutValues(value: unknown): value is CheckoutValues {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { firstName, lastName, email, confirmEmail, phone, terms } = value as Record<string, unknown>;
  return (
    typeof firstName === 'string' &&
    typeof lastName === 'string' &&
    typeof email === 'string' &&
    typeof confirmEmail === 'string' &&
    typeof phone === 'string' &&
    typeof terms === 'boolean'
  );
}

/**
 * Lets a route be entered only with an unpaid booking in progress for the screening in the URL
 * that has at least one seat; otherwise redirects to the movie list. Checked on entry only.
 */
export const bookingInProgressGuard: CanActivateFn = (route) => {
  const booking = inject(BookingStore).read();
  const screeningId = Number(route.paramMap.get('id'));
  const allowed =
    booking !== null &&
    booking.screeningId === screeningId &&
    booking.seats.length > 0 &&
    booking.paidEmail === undefined;
  return allowed || inject(Router).createUrlTree(['/']);
};

/** Lets `/confirmation` be entered only with a paid booking; otherwise redirects to the movie list. */
export const bookingPaidGuard: CanActivateFn = () => {
  const booking = inject(BookingStore).read();
  const allowed = booking !== null && booking.paidEmail !== undefined;
  return allowed || inject(Router).createUrlTree(['/']);
};
