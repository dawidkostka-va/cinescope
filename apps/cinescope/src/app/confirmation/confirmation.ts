import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { clearBooking, loadBooking } from '../booking';

@Component({
  selector: 'app-confirmation',
  imports: [MatButtonModule],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
})
export class Confirmation {
  private readonly router = inject(Router);

  /** The customer's email address; the route guard guarantees the booking is paid. */
  protected readonly email = loadBooking()?.email ?? '';

  /** Ends the booking and returns to the movie list. */
  protected finish(): void {
    clearBooking();
    void this.router.navigate(['/']);
  }
}
