import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { CinescopeApi } from '../cinescope-api.service';
import { CheckoutValues, formatPrice, readBooking, seatIdsOf, totalOf, updateBooking } from '../booking/booking';
import { ToastService } from '../toast/toast';
import { createCheckoutForm, messageOf } from './checkout-form';

const EMPTY_CHECKOUT: CheckoutValues = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

@Component({
  selector: 'app-checkout',
  imports: [MatButton, MatCheckboxModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.scss',
})
export class CheckoutComponent {
  private readonly api = inject(CinescopeApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  /** The booking in progress. The route guard guarantees that it exists when this opens. */
  private readonly booking = readBooking();
  readonly screeningId = this.booking?.screeningId ?? 0;
  readonly total = formatPrice(totalOf(this.booking?.items ?? []));

  readonly form = createCheckoutForm(this.booking?.checkout ?? EMPTY_CHECKOUT);

  /** True while the reservation request is in flight. */
  readonly submitting = signal(false);
  readonly payLabel = computed(() => (this.submitting() ? 'Processing…' : `Pay ${this.total}`));

  constructor() {
    // Every change is kept in the booking, so the values survive leaving and reloading the page.
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => updateBooking({ checkout: this.form.getRawValue() }));
  }

  readonly errorOf = messageOf;

  /** The terms checkbox counts as left once it has been toggled. */
  termsToggled(): void {
    this.form.controls.terms.markAsTouched();
  }

  back(): void {
    this.router.navigate(['/screenings', this.screeningId, 'summary']);
  }

  /** Sends the reservation when the form is valid; otherwise shows every message and stays here. */
  pay(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toasts.show('The form contains errors');
      return;
    }
    const booking = readBooking();
    if (!booking) {
      return;
    }
    const { firstName, lastName, email, phone } = this.form.getRawValue();
    this.submitting.set(true);
    this.api
      .createReservation({
        screeningId: booking.screeningId,
        seats: seatIdsOf(booking.items),
        customer: { firstName, lastName, email, phone },
        totalPrice: totalOf(booking.items),
      })
      .subscribe({
        next: () => {
          updateBooking({ paidEmail: email });
          this.router.navigateByUrl('/confirmation');
        },
        error: () => {
          this.submitting.set(false);
          this.toasts.show('Payment failed. Please try again.');
        },
      });
  }
}
