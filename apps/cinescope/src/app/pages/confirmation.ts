import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingService } from '../core/booking.service';

@Component({
  selector: 'app-confirmation',
  imports: [MatButton],
  template: `
    <h1 data-testid="confirmation-heading">Payment successful</h1>
    <p data-testid="confirmation-message">Your tickets will be sent shortly to {{ email }}</p>
    <button matButton="filled" data-testid="confirmation-continue-button" (click)="done()">Continue</button>
  `,
  styles: `
    :host {
      display: block;
      max-width: 600px;
      margin: 0 auto;
      padding: 24px;
    }
  `,
})
export class Confirmation {
  private readonly bookingService = inject(BookingService);
  private readonly router = inject(Router);
  protected readonly email = this.bookingService.booking()?.email ?? '';

  protected done(): void {
    this.bookingService.clear();
    this.router.navigateByUrl('/');
  }
}
