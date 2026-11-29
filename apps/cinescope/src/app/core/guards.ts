import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { BookingStore } from './booking-store';

export const inProgressBookingGuard: CanActivateFn = (route) => {
  const booking = inject(BookingStore).booking();
  const allowed =
    !!booking && !booking.paid && String(booking.screeningId) === route.paramMap.get('id') && booking.seats.length > 0;
  return allowed || inject(Router).createUrlTree(['/']);
};

export const paidBookingGuard: CanActivateFn = () => {
  return inject(BookingStore).booking()?.paid === true || inject(Router).createUrlTree(['/']);
};
