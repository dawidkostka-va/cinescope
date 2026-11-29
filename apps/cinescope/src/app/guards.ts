import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { BookingService } from './booking.service';

export const inProgressGuard: CanActivateFn = (route) => {
  const booking = inject(BookingService).booking();
  const id = Number(route.paramMap.get('id'));
  const allowed = !!booking && !booking.paid && booking.screeningId === id && booking.seats.length > 0;
  return allowed || inject(Router).createUrlTree(['/']);
};

export const paidGuard: CanActivateFn = () => {
  const allowed = inject(BookingService).booking()?.paid === true;
  return allowed || inject(Router).createUrlTree(['/']);
};
