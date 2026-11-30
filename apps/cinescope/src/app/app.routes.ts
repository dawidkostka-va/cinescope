import { Routes } from '@angular/router';
import { bookingGuard, confirmationGuard } from './booking/booking.guard';
import { CheckoutComponent } from './checkout/checkout.component';
import { ConfirmationComponent } from './confirmation/confirmation.component';
import { MovieListComponent } from './movie-list/movie-list.component';
import { SeatMapComponent } from './seat-map/seat-map.component';
import { SummaryComponent } from './summary/summary.component';

export const appRoutes: Routes = [
  { path: '', component: MovieListComponent },
  { path: 'screenings/:id/seats', component: SeatMapComponent },
  { path: 'screenings/:id/summary', component: SummaryComponent, canActivate: [bookingGuard] },
  { path: 'screenings/:id/checkout', component: CheckoutComponent, canActivate: [bookingGuard] },
  { path: 'confirmation', component: ConfirmationComponent, canActivate: [confirmationGuard] },
  { path: '**', redirectTo: '' },
];
