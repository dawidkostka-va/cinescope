import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { BookingService } from './booking.service';

/**
 * Lets a route through only when the booking in progress is unpaid, belongs to the screening in
 * the URL and holds at least one seat (section 3.1). Otherwise redirects to `/`.
 */
export const bookingGuard: CanActivateFn = (route) => {
  const booking = inject(BookingService).current();
  const screeningId = Number(route.paramMap.get('id'));
  if (
    booking &&
    booking.paidEmail === undefined &&
    booking.screeningId === screeningId &&
    booking.seats.length > 0
  ) {
    return true;
  }
  return inject(Router).createUrlTree(['/']);
};

/** Lets a route through only when the booking has been paid (section 3.1). Otherwise redirects to `/`. */
export const paidBookingGuard: CanActivateFn = () => {
  const booking = inject(BookingService).current();
  if (booking?.paidEmail !== undefined) {
    return true;
  }
  return inject(Router).createUrlTree(['/']);
};
