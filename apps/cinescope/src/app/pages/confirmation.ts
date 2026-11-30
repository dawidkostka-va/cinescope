import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingService } from '../core/booking.service';

@Component({
  selector: 'app-confirmation-page',
  imports: [MatButtonModule],
  template: `
    <div class="page">
      <h1 data-testid="confirmation-heading">Payment successful</h1>
      <p data-testid="confirmation-message">Your tickets will be sent shortly to {{ bookingService.booking()?.email }}</p>
      <button matButton="filled" type="button" data-testid="confirmation-continue-button" (click)="finish()">Continue</button>
    </div>
  `,
})
export class ConfirmationPage {
  protected readonly bookingService = inject(BookingService);
  private readonly router = inject(Router);

  protected finish(): void {
    this.bookingService.clear();
    this.router.navigateByUrl('/');
  }
}
