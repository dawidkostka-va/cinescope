import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingStore } from '../booking/booking';

@Component({
  selector: 'app-confirmation',
  imports: [MatButtonModule],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
})
export class Confirmation {
  private readonly router = inject(Router);
  private readonly store = inject(BookingStore);

  /** The email the booking was paid with; the route guard guarantees the booking is paid. */
  protected readonly email = this.store.get()?.paidEmail ?? '';

  /** Clears the booking and returns to the movie list. */
  protected onContinue(): void {
    this.store.clear();
    void this.router.navigate(['/']);
  }
}
