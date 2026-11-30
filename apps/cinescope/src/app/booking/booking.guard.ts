import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { readBooking } from './booking';

/** Lets the confirmation open only once the booking in progress is paid; otherwise redirects to the movie list. */
export const confirmationGuard: CanActivateFn = () => {
  const booking = readBooking();
  return booking?.paidEmail !== undefined ? true : inject(Router).createUrlTree(['/']);
};

/**
 * Lets a route for screening `:id` open only while the booking in progress is unpaid, belongs
 * to that screening and holds at least one seat; otherwise redirects to the movie list.
 */
export const bookingGuard: CanActivateFn = (route) => {
  const booking = readBooking();
  const allowed =
    booking !== null &&
    booking.paidEmail === undefined &&
    booking.items.length > 0 &&
    String(booking.screeningId) === route.paramMap.get('id');
  return allowed ? true : inject(Router).createUrlTree(['/']);
};
