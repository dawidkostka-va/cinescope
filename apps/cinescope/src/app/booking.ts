import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { parseSeatId } from './seat-selection/auditorium';

/** The values typed into the checkout form, kept as they are typed (section 7.1). */
export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

/**
 * The booking in progress, kept in sessionStorage so it survives a reload (section 3.1).
 * `seats` are seat identifiers; a couch contributes both of its identifiers.
 */
export interface Booking {
  screeningId: number;
  seats: string[];
  /** Checkout values; absent until the customer has typed something on the checkout. */
  checkout?: CheckoutValues;
  /** Set once the booking is paid: the customer's email address. A paid booking is no longer in progress. */
  paidEmail?: string;
}

const STORAGE_KEY = 'cinescope.booking';

/** Parses the `:id` route parameter; returns null when it is not a plain number. */
export function parseScreeningId(raw: string | null): number | null {
  return raw !== null && /^\d+$/.test(raw) ? Number(raw) : null;
}

const CHECKOUT_TEXT_FIELDS = ['firstName', 'lastName', 'email', 'confirmEmail', 'phone'] as const;

function isCheckoutValues(value: unknown): value is CheckoutValues {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const values = value as Partial<Record<keyof CheckoutValues, unknown>>;
  return typeof values.terms === 'boolean' && CHECKOUT_TEXT_FIELDS.every((field) => typeof values[field] === 'string');
}

function isBooking(value: unknown): value is Booking {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { screeningId, seats, checkout, paidEmail } = value as Partial<Record<keyof Booking, unknown>>;
  return (
    typeof screeningId === 'number' &&
    Array.isArray(seats) &&
    seats.every((seat) => typeof seat === 'string' && parseSeatId(seat) !== null) &&
    (checkout === undefined || isCheckoutValues(checkout)) &&
    (paidEmail === undefined || typeof paidEmail === 'string')
  );
}

/** The stored booking, whatever screening it belongs to; null when there is none or it is unreadable. */
export function loadBooking(): Booking | null {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(raw);
    return isBooking(value) ? value : null;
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

/** Changes the booking in progress and keeps its other fields (form values included). No-op without a booking. */
export function updateBooking(changes: Partial<Booking>): void {
  const booking = loadBooking();
  if (booking !== null) {
    saveBooking({ ...booking, ...changes });
  }
}

/**
 * The stored booking when it is in progress (unpaid), belongs to the screening and holds at least
 * one seat; otherwise null.
 */
export function bookingFor(screeningId: number | null): Booking | null {
  const booking = loadBooking();
  if (booking === null || screeningId === null || booking.screeningId !== screeningId) {
    return null;
  }
  return booking.seats.length > 0 && booking.paidEmail === undefined ? booking : null;
}

/** The stored booking when it is paid; otherwise null. */
export function paidBookingFor(): Booking | null {
  const booking = loadBooking();
  return booking !== null && booking.paidEmail !== undefined ? booking : null;
}

/** Guards the summary and checkout routes: without a matching booking, redirects to `/`. */
export const bookingGuard: CanActivateFn = (route) => {
  const router = inject(Router);
  return bookingFor(parseScreeningId(route.paramMap.get('id'))) !== null ? true : router.createUrlTree(['/']);
};

/** Guards the confirmation route: without a paid booking, redirects to `/`. */
export const confirmationGuard: CanActivateFn = () => {
  const router = inject(Router);
  return paidBookingFor() !== null ? true : router.createUrlTree(['/']);
};
