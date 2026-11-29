import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingService } from '../booking.service';

@Component({
  selector: 'app-confirmation',
  imports: [MatButtonModule],
  template: `
    <div class="page">
      <h1 data-testid="confirmation-heading">Payment successful</h1>
      <p data-testid="confirmation-message">Your tickets will be sent shortly to {{ email }}</p>
      <button matButton="filled" type="button" data-testid="confirmation-continue-button" (click)="finish()">Continue</button>
    </div>
  `,
  styles: `
    .page {
      max-width: 900px;
      margin: 0 auto;
      padding: 24px;
    }
  `,
})
export class Confirmation {
  private readonly router = inject(Router);
  private readonly bookingService = inject(BookingService);
  protected readonly email = this.bookingService.booking()?.email ?? '';

  protected finish(): void {
    this.bookingService.clear();
    this.router.navigate(['/']);
  }
}
