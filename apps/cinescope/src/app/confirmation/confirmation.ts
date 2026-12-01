import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingStore } from '../booking/booking-store';

@Component({
  selector: 'app-confirmation',
  imports: [MatButtonModule],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
})
export class Confirmation {
  private readonly bookingStore = inject(BookingStore);
  private readonly router = inject(Router);

  /**
   * Email address the booking was paid with. The route guard only lets a paid booking in, so this is set;
   * it is read once so the text does not change while the booking is cleared.
   */
  protected readonly email = this.bookingStore.booking()?.paidEmail ?? '';

  /** Clears the booking and returns to the movie list. */
  protected continue(): void {
    this.bookingStore.clear();
    void this.router.navigate(['/']);
  }
}
