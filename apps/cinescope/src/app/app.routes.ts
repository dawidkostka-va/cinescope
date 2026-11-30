import { Route } from '@angular/router';
import { bookingInProgressGuard, bookingPaidGuard } from './core/booking';
import { Checkout } from './checkout/checkout';
import { Confirmation } from './confirmation/confirmation';
import { MovieList } from './movie-list/movie-list';
import { SeatSelection } from './seat-selection/seat-selection';
import { TicketSummary } from './ticket-summary/ticket-summary';

export const appRoutes: Route[] = [
  { path: '', component: MovieList },
  { path: 'screenings/:id/seats', component: SeatSelection },
  {
    path: 'screenings/:id/summary',
    component: TicketSummary,
    canActivate: [bookingInProgressGuard],
  },
  {
    path: 'screenings/:id/checkout',
    component: Checkout,
    canActivate: [bookingInProgressGuard],
  },
  {
    path: 'confirmation',
    component: Confirmation,
    canActivate: [bookingPaidGuard],
  },
  { path: '**', redirectTo: '' },
];
