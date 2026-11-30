import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingStore } from '../core/booking';

/**
 * Payment successful (spec 8). The email is read once, when the screen opens: `Continue` clears
 * the booking, and the text must not change while the router leaves the screen.
 */
@Component({
  selector: 'app-confirmation',
  imports: [MatButtonModule],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
})
export class Confirmation {
  private readonly router = inject(Router);
  private readonly bookings = inject(BookingStore);

  readonly email = this.bookings.booking()?.paidEmail ?? '';

  /** Clears the booking and returns to the movie list (spec 8). */
  continue(): void {
    this.bookings.clear();
    void this.router.navigateByUrl('/');
  }
}
