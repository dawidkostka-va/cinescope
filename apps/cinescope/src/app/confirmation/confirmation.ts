import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingStore } from '../booking';

@Component({
  selector: 'app-confirmation',
  imports: [MatButtonModule],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
})
export class Confirmation {
  private readonly router = inject(Router);
  private readonly bookings = inject(BookingStore);

  /** Email address the booking was paid with; the route guard guarantees the booking is paid. */
  readonly email = this.bookings.read()?.paidEmail ?? '';

  /** Clears the paid booking and returns to the movie list. */
  continueToMovies(): void {
    this.bookings.clear();
    this.router.navigateByUrl('/');
  }
}
