import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingService } from '../booking';

@Component({
  imports: [MatButtonModule],
  selector: 'app-confirmation',
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
})
export class Confirmation {
  private readonly router = inject(Router);
  private readonly bookingService = inject(BookingService);

  /** The email address the booking was paid with; the route guard admits only paid bookings. */
  readonly email = this.bookingService.read()?.paidEmail ?? '';

  /** Clears the booking and returns to the movie list. */
  finish(): void {
    this.bookingService.clear();
    this.router.navigateByUrl('/');
  }
}
