import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { BookingService } from './booking.service';

export const inProgressBookingGuard: CanActivateFn = (route) => {
  const booking = inject(BookingService).booking();
  const ok =
    !!booking &&
    !booking.paid &&
    booking.items.length > 0 &&
    String(booking.screeningId) === route.paramMap.get('id');
  return ok || inject(Router).parseUrl('/');
};

export const paidBookingGuard: CanActivateFn = () => {
  const booking = inject(BookingService).booking();
  return !!booking?.paid || inject(Router).parseUrl('/');
};
