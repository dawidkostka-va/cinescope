import { Route } from '@angular/router';
import { inProgressBookingGuard, paidBookingGuard } from './core/guards';

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./pages/movie-list').then((m) => m.MovieList) },
  { path: 'screenings/:id/seats', loadComponent: () => import('./pages/seat-map').then((m) => m.SeatMap) },
  {
    path: 'screenings/:id/summary',
    canActivate: [inProgressBookingGuard],
    loadComponent: () => import('./pages/summary').then((m) => m.Summary),
  },
  {
    path: 'screenings/:id/checkout',
    canActivate: [inProgressBookingGuard],
    loadComponent: () => import('./pages/checkout').then((m) => m.Checkout),
  },
  {
    path: 'confirmation',
    canActivate: [paidBookingGuard],
    loadComponent: () => import('./pages/confirmation').then((m) => m.Confirmation),
  },
  { path: '**', redirectTo: '' },
];
