import { inject, Injectable } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

/** The values typed into the checkout form. */
export interface CustomerDetails {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

/** The booking: a screening and the seats chosen for it. */
export interface Booking {
  screeningId: number;
  /** Seat identifiers (`R<row>C<column>`); a couch contributes both of its identifiers. */
  seats: string[];
  /** The checkout form values as last typed; absent until the customer types one. */
  details?: CustomerDetails;
  /** The customer's email address once the booking is paid. */
  paidEmail?: string;
}

const BOOKING_KEY = 'cinescope.booking';

/** Keeps the booking in `sessionStorage`, so it survives a page reload. */
@Injectable({ providedIn: 'root' })
export class BookingStore {
  get(): Booking | null {
    const raw = sessionStorage.getItem(BOOKING_KEY);
    if (raw === null) {
      return null;
    }
    try {
      return JSON.parse(raw) as Booking;
    } catch {
      return null;
    }
  }

  set(booking: Booking): void {
    sessionStorage.setItem(BOOKING_KEY, JSON.stringify(booking));
  }

  /** Changes some fields of the booking in progress and keeps the others. */
  update(changes: Partial<Booking>): void {
    const current = this.get();
    if (current !== null) {
      this.set({ ...current, ...changes });
    }
  }

  clear(): void {
    sessionStorage.removeItem(BOOKING_KEY);
  }
}

/** Lets a route be entered only with an unpaid booking for its screening that holds at least one seat; otherwise redirects to `/`. */
export const bookingInProgressGuard: CanActivateFn = (route) => {
  const booking = inject(BookingStore).get();
  const screeningId = Number(route.paramMap.get('id'));
  const allowed =
    booking !== null &&
    booking.screeningId === screeningId &&
    booking.seats.length > 0 &&
    booking.paidEmail === undefined;
  return allowed ? true : inject(Router).createUrlTree(['/']);
};

/** Lets a route be entered only with a paid booking; otherwise redirects to `/`. */
export const bookingPaidGuard: CanActivateFn = () => {
  const booking = inject(BookingStore).get();
  const allowed = booking !== null && booking.paidEmail !== undefined;
  return allowed ? true : inject(Router).createUrlTree(['/']);
};
