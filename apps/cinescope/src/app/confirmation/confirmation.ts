import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingService } from '../booking';

@Component({
  selector: 'app-confirmation',
  imports: [MatButtonModule],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Confirmation {
  private readonly bookings = inject(BookingService);
  private readonly router = inject(Router);

  /** The route guard guarantees a paid booking, so its email address is present. */
  readonly email = this.bookings.read()?.email ?? '';

  /** Clears the booking and returns to the movie list. */
  finish(): void {
    this.bookings.clear();
    void this.router.navigate(['/']);
  }
}
