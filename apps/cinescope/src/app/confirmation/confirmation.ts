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

  /** The email address of the paid booking; the route guard guarantees the booking is paid. */
  readonly email = loadBooking()?.paid?.email ?? '';

  /** `Continue` clears the booking and returns to the movie list. */
  finish(): void {
    clearBooking();
    void this.router.navigateByUrl('/');
  }
}
