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
  private readonly booking = inject(BookingStore);
  private readonly router = inject(Router);

  /** Email address the booking was paid with; read once, so it stays shown while the booking is cleared. */
  protected readonly email = this.booking.booking()?.paidEmail ?? '';

  /** Clears the booking and returns to the movie list. */
  protected continue(): void {
    this.booking.clear();
    void this.router.navigateByUrl('/');
  }
}
