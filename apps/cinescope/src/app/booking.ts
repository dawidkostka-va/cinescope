import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

/** Values typed into the checkout form (section 7), kept as they are typed. */
export interface CheckoutDetails {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

/** The booking in progress, kept in `sessionStorage` (section 3.1). */
export interface Booking {
  screeningId: number;
  /** Seat identifiers; a couch contributes both of its identifiers. */
  seats: string[];
  details: CheckoutDetails;
  /** Set once the payment succeeded. */
  paid: boolean;
  /** The customer's email address; set once paid. */
  email: string;
}

export const EMPTY_DETAILS: CheckoutDetails = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

/** A new, empty booking for a screening. */
export function emptyBooking(screeningId: number): Booking {
  return { screeningId, seats: [], details: { ...EMPTY_DETAILS }, paid: false, email: '' };
}

const STORAGE_KEY = 'cinescope.booking';

/** The stored booking, or `null` when there is none or it cannot be read. */
export function loadBooking(): Booking | null {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<Booking>;
    if (typeof parsed.screeningId !== 'number' || !Array.isArray(parsed.seats)) {
      return null;
    }
    return {
      screeningId: parsed.screeningId,
      seats: parsed.seats,
      details: { ...EMPTY_DETAILS, ...parsed.details },
      paid: parsed.paid === true,
      email: typeof parsed.email === 'string' ? parsed.email : '',
    };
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
 * Lets a route `:id` be entered only with an unpaid booking of that screening that has at least
 * one seat; otherwise redirects to the movie list. Runs on every entry, including a reload.
 */
export const bookingGuard: CanActivateFn = (route) => {
  const booking = loadBooking();
  const screeningId = Number(route.paramMap.get('id'));
  const matches =
    booking !== null &&
    booking.screeningId === screeningId &&
    booking.seats.length > 0 &&
    !booking.paid;
  return matches || inject(Router).createUrlTree(['/']);
};

/** Lets the confirmation route be entered only with a paid booking; otherwise redirects to `/`. */
export const paidBookingGuard: CanActivateFn = () => {
  const booking = loadBooking();
  return (booking !== null && booking.paid) || inject(Router).createUrlTree(['/']);
};
