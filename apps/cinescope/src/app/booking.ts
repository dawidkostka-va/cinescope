import { Injectable, inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import type { CheckoutForm } from './checkout/checkout-form';

/** The booking: its screening, the seats chosen so far, and the checkout values. */
export interface Booking {
  screeningId: number;
  /** Seat identifiers; a couch contributes both of its seats. */
  seats: string[];
  /** The checkout form values, kept as they are typed. */
  form?: CheckoutForm;
  /** The customer's email address once the booking is paid; absent while in progress. */
  paidEmail?: string;
}

const STORAGE_KEY = 'cinescope.booking';

/** Keeps the booking in `sessionStorage`, so it survives a reload. */
@Injectable({ providedIn: 'root' })
export class BookingService {
  /** The stored booking, or null when there is none. */
  read(): Booking | null {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw === null ? null : (JSON.parse(raw) as Booking);
  }

  write(booking: Booking): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
  }

  /** Changes some fields of the stored booking and keeps the others. */
  update(changes: Partial<Booking>): void {
    const booking = this.read();
    if (booking !== null) {
      this.write({ ...booking, ...changes });
    }
  }

  clear(): void {
    sessionStorage.removeItem(STORAGE_KEY);
  }
}

/**
 * Lets a route be entered only with an unpaid booking that has seats for its screening;
 * otherwise `/`.
 */
export const bookingInProgressGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const booking = inject(BookingService).read();
  const screeningId = Number(route.paramMap.get('id'));
  const allowed =
    booking !== null &&
    booking.paidEmail === undefined &&
    booking.screeningId === screeningId &&
    booking.seats.length > 0;
  return allowed ? true : inject(Router).createUrlTree(['/']);
};

/** Lets the confirmation be entered only with a paid booking; otherwise `/`. */
export const bookingPaidGuard: CanActivateFn = () => {
  const booking = inject(BookingService).read();
  const allowed = booking !== null && booking.paidEmail !== undefined;
  return allowed ? true : inject(Router).createUrlTree(['/']);
};
