import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { BookingService } from './booking.service';

export const unpaidBookingGuard: CanActivateFn = (route) => {
  const state = inject(BookingService).state();
  const ok =
    !state.paid && state.seats.length > 0 && state.screeningId === Number(route.paramMap.get('id'));
  return ok || inject(Router).createUrlTree(['/']);
};

export const paidBookingGuard: CanActivateFn = () =>
  inject(BookingService).state().paid || inject(Router).createUrlTree(['/']);
