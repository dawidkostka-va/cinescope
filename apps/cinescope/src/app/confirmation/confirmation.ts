import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BookingStore } from '../core/booking-store';

@Component({
  selector: 'app-confirmation',
  imports: [MatButtonModule],
  template: `
    <div class="page">
      <h1 data-testid="confirmation-heading">Payment successful</h1>
      <p data-testid="confirmation-message">Your tickets will be sent shortly to {{ email }}</p>
      <button matButton="filled" type="button" data-testid="confirmation-continue-button" (click)="proceed()">
        Continue
      </button>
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
  private readonly store = inject(BookingStore);
  private readonly router = inject(Router);

  protected readonly email = this.store.booking()?.email ?? '';

  protected proceed(): void {
    this.store.clear();
    this.router.navigateByUrl('/');
  }
}
