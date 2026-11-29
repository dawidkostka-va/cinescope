import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { BookingService } from './booking.service';

export const unpaidBookingGuard: CanActivateFn = (route) => {
  const booking = inject(BookingService).booking();
  const router = inject(Router);
  const matches =
    !booking.paid &&
    booking.seats.length > 0 &&
    String(booking.screeningId) === route.paramMap.get('id');
  return matches || router.parseUrl('/');
};

export const paidBookingGuard: CanActivateFn = () => {
  const booking = inject(BookingService).booking();
  return booking.paid || inject(Router).parseUrl('/');
};
