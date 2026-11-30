import { Routes } from '@angular/router';
import { bookingGuard, confirmationGuard } from './booking';
import { Checkout } from './checkout/checkout';
import { Confirmation } from './confirmation/confirmation';
import { MovieList } from './movie-list/movie-list';
import { SeatMap } from './seat-map/seat-map';
import { Summary } from './summary/summary';

export const appRoutes: Routes = [
  { path: '', component: MovieList, pathMatch: 'full' },
  { path: 'screenings/:id/seats', component: SeatMap },
  { path: 'screenings/:id/summary', component: Summary, canActivate: [bookingGuard] },
  { path: 'screenings/:id/checkout', component: Checkout, canActivate: [bookingGuard] },
  { path: 'confirmation', component: Confirmation, canActivate: [confirmationGuard] },
  { path: '**', redirectTo: '' },
];
