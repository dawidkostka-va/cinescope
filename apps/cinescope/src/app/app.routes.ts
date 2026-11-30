import { Route } from '@angular/router';
import { bookingGuard, confirmationGuard } from './booking';
import { Checkout } from './checkout/checkout';
import { Confirmation } from './confirmation/confirmation';
import { MovieList } from './movie-list/movie-list';
import { BookingSummary } from './summary/booking-summary';
import { SeatSelection } from './seat-selection/seat-selection';

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', component: MovieList },
  { path: 'screenings/:id/seats', component: SeatSelection },
  { path: 'screenings/:id/summary', canActivate: [bookingGuard], component: BookingSummary },
  { path: 'screenings/:id/checkout', canActivate: [bookingGuard], component: Checkout },
  { path: 'confirmation', canActivate: [confirmationGuard], component: Confirmation },
  { path: '**', redirectTo: '' },
];
