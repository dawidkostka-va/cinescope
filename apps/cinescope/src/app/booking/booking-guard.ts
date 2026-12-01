import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { BookingStore } from './booking-store';

/**
 * Lets a screen for `/screenings/:id/…` open only while an unpaid booking with at least one seat
 * belongs to that screening. Otherwise the customer is sent to the movie list.
 */
export const bookingInProgressGuard: CanActivateFn = (route) => {
  const booking = inject(BookingStore).booking();
  const matches =
    booking !== null &&
    booking.paidEmail === null &&
    booking.seats.length > 0 &&
    String(booking.screeningId) === route.paramMap.get('id');
  return matches ? true : inject(Router).createUrlTree(['/']);
};

/** Lets the confirmation screen open only once the booking is paid. Otherwise the customer is sent to the movie list. */
export const bookingPaidGuard: CanActivateFn = () => {
  const booking = inject(BookingStore).booking();
  const paid = booking !== null && booking.paidEmail !== null;
  return paid ? true : inject(Router).createUrlTree(['/']);
};
