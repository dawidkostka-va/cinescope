import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { BookingService } from './booking.service';

export const bookingInProgressGuard: CanActivateFn = (route) => {
  const booking = inject(BookingService).booking();
  const id = Number(route.paramMap.get('id'));
  const allowed =
    !!booking && !booking.paid && booking.screeningId === id && booking.seats.length > 0;
  return allowed || inject(Router).parseUrl('/');
};

export const bookingPaidGuard: CanActivateFn = () => {
  const booking = inject(BookingService).booking();
  return booking?.paid === true || inject(Router).parseUrl('/');
};
