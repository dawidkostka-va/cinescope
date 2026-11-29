import { Route } from '@angular/router';
import { bookingInProgressGuard, bookingPaidGuard } from './core/guards';
import { MovieList } from './movies/movie-list';

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', component: MovieList },
  {
    path: 'screenings/:id/seats',
    loadComponent: () => import('./seats/seat-selection').then((m) => m.SeatSelection),
  },
  {
    path: 'screenings/:id/summary',
    canActivate: [bookingInProgressGuard],
    loadComponent: () => import('./summary/summary').then((m) => m.Summary),
  },
  {
    path: 'screenings/:id/checkout',
    canActivate: [bookingInProgressGuard],
    loadComponent: () => import('./checkout/checkout').then((m) => m.Checkout),
  },
  {
    path: 'confirmation',
    canActivate: [bookingPaidGuard],
    loadComponent: () => import('./confirmation/confirmation').then((m) => m.Confirmation),
  },
  { path: '**', redirectTo: '' },
];
