import { Route } from '@angular/router';
import { inProgressBookingGuard, paidBookingGuard } from './core/guards';
import { CheckoutPage } from './pages/checkout';
import { ConfirmationPage } from './pages/confirmation';
import { MovieListPage } from './pages/movie-list';
import { SeatSelectionPage } from './pages/seat-selection';
import { SummaryPage } from './pages/summary';

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', component: MovieListPage },
  { path: 'screenings/:id/seats', component: SeatSelectionPage },
  { path: 'screenings/:id/summary', component: SummaryPage, canActivate: [inProgressBookingGuard] },
  { path: 'screenings/:id/checkout', component: CheckoutPage, canActivate: [inProgressBookingGuard] },
  { path: 'confirmation', component: ConfirmationPage, canActivate: [paidBookingGuard] },
  { path: '**', redirectTo: '' },
];
