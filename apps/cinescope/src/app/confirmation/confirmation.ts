import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingService } from '../core/booking';

@Component({
  selector: 'app-confirmation',
  imports: [MatButtonModule],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
})
export class Confirmation {
  private readonly bookings = inject(BookingService);
  private readonly router = inject(Router);

  /** The email address of the paid booking; the route guard guarantees the booking exists. */
  readonly email = this.bookings.current()?.paidEmail ?? '';

  /** `Continue` clears the booking and opens `/`. */
  finish(): void {
    this.bookings.clear();
    void this.router.navigate(['/']);
  }
}
