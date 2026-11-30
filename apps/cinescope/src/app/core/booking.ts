import { Injectable, inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router, UrlTree } from '@angular/router';

const STORAGE_KEY = 'cinescope.booking';

/** The values of the checkout form (spec section 7). */
export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

/** The booking kept in `sessionStorage` (spec section 3.1). */
export interface Booking {
  screeningId: number;
  /** Seat identifiers; a selected couch contributes both of its identifiers. */
  seats: string[];
  /** The checkout form values as last typed. */
  checkout?: CheckoutValues;
  /** The customer's email once the booking is paid. */
  paidEmail?: string;
}

/** A booking is in progress until it is paid. */
export function isInProgress(booking: Booking | null, screeningId: number): booking is Booking {
  return booking !== null && booking.screeningId === screeningId && booking.paidEmail === undefined;
}

/**
 * The booking the seat map of a screening starts from: the booking in progress for that
 * screening, or a new empty one.
 */
export function seatMapBooking(stored: Booking | null, screeningId: number): Booking {
  return isInProgress(stored, screeningId) ? stored : { screeningId, seats: [] };
}

function isStoredBooking(value: unknown): value is Booking {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Partial<Record<keyof Booking, unknown>>;
  return typeof candidate.screeningId === 'number' && Array.isArray(candidate.seats);
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  /** The stored booking, or `null` when there is none or it is unreadable. */
  current(): Booking | null {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    try {
      const value: unknown = JSON.parse(raw);
      return isStoredBooking(value) ? value : null;
    } catch {
      return null;
    }
  }

  save(booking: Booking): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
  }

  /** Changes fields of the stored booking; does nothing when there is none. */
  update(changes: Partial<Booking>): void {
    const current = this.current();
    if (current) {
      this.save({ ...current, ...changes });
    }
  }

  clear(): void {
    sessionStorage.removeItem(STORAGE_KEY);
  }
}

/**
 * Guards the confirmation route: entering it needs a paid booking. Otherwise the customer
 * goes to `/`.
 */
export const bookingPaidGuard: CanActivateFn = (): boolean | UrlTree => {
  const booking = inject(BookingService).current();
  if (booking !== null && booking.paidEmail !== undefined) {
    return true;
  }
  return inject(Router).createUrlTree(['/']);
};

/**
 * Guards the summary and checkout routes: entering them needs an unpaid booking for the
 * screening in the URL with at least one seat. Otherwise the customer goes to `/`.
 */
export const bookingInProgressGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
): boolean | UrlTree => {
  const booking = inject(BookingService).current();
  const screeningId = Number(route.paramMap.get('id'));
  if (isInProgress(booking, screeningId) && booking.seats.length > 0) {
    return true;
  }
  return inject(Router).createUrlTree(['/']);
};
