import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { Router } from '@angular/router';
import { clearBooking, readBooking } from '../booking/booking';

@Component({
  selector: 'app-confirmation',
  imports: [MatButton],
  templateUrl: './confirmation.component.html',
  styleUrl: './confirmation.component.scss',
})
export class ConfirmationComponent {
  private readonly router = inject(Router);

  /** The email the booking was paid with. The route guard guarantees that a paid booking exists when this opens. */
  readonly email = readBooking()?.paidEmail ?? '';

  /** Clears the booking and returns to the movie list. */
  finish(): void {
    clearBooking();
    this.router.navigateByUrl('/');
  }
}
