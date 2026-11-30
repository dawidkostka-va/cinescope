import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { clearBooking, paidBookingFor } from '../booking';

/** Payment successful (section 8). The route guard only lets this screen open with a paid booking. */
@Component({
  selector: 'app-confirmation',
  imports: [MatButtonModule],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
})
export class Confirmation {
  private readonly router = inject(Router);

  /** The customer's email address, as typed on the checkout form. */
  readonly email = paidBookingFor()?.paidEmail ?? '';

  /** Clears the booking and returns to the movie list. */
  onContinue(): void {
    clearBooking();
    void this.router.navigate(['/']);
  }
}
