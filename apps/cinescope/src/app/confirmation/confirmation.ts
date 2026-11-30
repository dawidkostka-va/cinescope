import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingService } from '../booking/booking.service';

/** `/confirmation`: the payment succeeded (section 8). Only reachable with a paid booking. */
@Component({
  selector: 'app-confirmation',
  imports: [MatButton],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
})
export class Confirmation {
  private readonly router = inject(Router);
  private readonly booking = inject(BookingService);

  /** The customer's email address, from the paid booking. */
  protected readonly email = this.booking.current()?.paidEmail ?? '';

  /** `Continue` clears the booking and returns to the movie list. */
  protected continue(): void {
    this.booking.clear();
    void this.router.navigate(['/']);
  }
}
