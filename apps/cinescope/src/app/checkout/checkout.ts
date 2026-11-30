import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { loadBooking, updateBooking } from '../booking';
import { CinemaApi } from '../cinema-api';
import { NewReservation } from '../models';
import { showToast } from '../toast';
import { formatPrice, ticketsFor } from '../summary/tickets';
import { CheckoutField, createCheckoutForm, EMPTY_CHECKOUT, errorMessage } from './checkout-form';

/**
 * Customer details and payment (section 7). The route guard only lets this screen open with an
 * in-progress booking for its screening, so the booking read here is always present.
 */
@Component({
  selector: 'app-checkout',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  private readonly booking = loadBooking();
  private readonly tickets = ticketsFor(this.booking?.seats ?? []);
  private readonly totalAmount = this.tickets.reduce((sum, ticket) => sum + ticket.price, 0);

  readonly total = formatPrice(this.totalAmount);
  readonly form = createCheckoutForm(this.booking?.checkout ?? EMPTY_CHECKOUT);

  /** True while the reservation request is in flight. */
  readonly paying = signal(false);

  constructor() {
    // Every change is kept in the booking, so Back, reload and a new visit show the same values (section 7.1).
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => updateBooking({ checkout: this.form.getRawValue() }));

    // Confirm email is compared with Email, so it is re-checked whenever Email changes.
    this.form.controls.email.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.form.controls.confirmEmail.updateValueAndValidity());
  }

  /** The message shown under a field: only once it has been left (or Pay was clicked). */
  error(field: CheckoutField): string | null {
    const control = this.form.controls[field];
    return control.touched ? errorMessage(field, control.errors) : null;
  }

  /** The terms checkbox counts as left once it is toggled. */
  termsToggled(): void {
    this.form.controls.terms.markAsTouched();
  }

  back(): void {
    if (this.booking) {
      void this.router.navigate(['/screenings', this.booking.screeningId, 'summary']);
    }
  }

  pay(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      showToast(this.snackBar, 'The form contains errors');
      return;
    }
    if (!this.booking || this.paying()) {
      return;
    }

    const values = this.form.getRawValue();
    const reservation: NewReservation = {
      screeningId: this.booking.screeningId,
      seats: this.tickets.flatMap((ticket) => ticket.seatIds),
      customer: {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone,
      },
      totalPrice: this.totalAmount,
    };

    this.paying.set(true);
    this.api
      .createReservation(reservation)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          updateBooking({ paidEmail: values.email });
          void this.router.navigate(['/confirmation']);
        },
        error: () => {
          this.paying.set(false);
          showToast(this.snackBar, 'Payment failed. Please try again.');
        },
      });
  }
}
