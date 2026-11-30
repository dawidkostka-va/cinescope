import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';

/** The values typed into the checkout form (section 7.1). */
export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

/** The booking in progress (section 3.1). Seats are seat identifiers, a couch holds both of its identifiers. */
export interface Booking {
  screeningId: number;
  seats: string[];
  /** The checkout values as typed; absent until the customer types something. */
  form?: CheckoutValues;
  /** Set once the reservation is paid, with the customer's email address. */
  paid?: { email: string };
}

const STORAGE_KEY = 'cinescope.booking';

export function loadBooking(): Booking | null {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return null;
  }
  try {
    const booking = JSON.parse(raw) as Booking;
    return typeof booking.screeningId === 'number' && Array.isArray(booking.seats) ? booking : null;
  } catch {
    return null;
  }
}

export function saveBooking(booking: Booking): void {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
}

export function clearBooking(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}

/**
 * Lets a route be entered only with an unpaid booking for its screening that has at least one
 * seat; otherwise redirects to `/`. Runs each time the route is entered, including on a reload.
 */
export const bookingGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const booking = loadBooking();
  const screeningId = Number(route.paramMap.get('id'));
  if (booking && !booking.paid && booking.screeningId === screeningId && booking.seats.length > 0) {
    return true;
  }
  return inject(Router).createUrlTree(['/']);
};

/** Lets a route be entered only with a paid booking; otherwise redirects to `/`. */
export const paidBookingGuard: CanActivateFn = () => {
  return loadBooking()?.paid ? true : inject(Router).createUrlTree(['/']);
};
