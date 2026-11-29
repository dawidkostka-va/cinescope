import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingService } from '../core/booking.service';

@Component({
  selector: 'app-confirmation',
  imports: [MatButtonModule],
  template: `
    <div class="page">
      <h1 data-testid="confirmation-heading">Payment successful</h1>
      <p data-testid="confirmation-message">Your tickets will be sent shortly to {{ booking.state().email }}</p>
      <button mat-flat-button type="button" data-testid="confirmation-continue-button" (click)="done()">Continue</button>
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
export class ConfirmationComponent {
  protected readonly booking = inject(BookingService);
  private readonly router = inject(Router);

  protected done(): void {
    this.booking.clear();
    this.router.navigateByUrl('/');
  }
}
