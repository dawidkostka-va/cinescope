import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { BookingStore, CheckoutValues } from '../core/booking';
import { CinemaApi } from '../core/cinema-api';
import { NewReservation } from '../core/cinema.models';
import { formatPrice, totalPrice } from '../core/pricing';
import { sortUnits, unitSeatIds } from '../core/selection';
import { Toast } from '../core/toast';

/** A valid address: no spaces or `@` around one `@`, and a dot with characters on both sides. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The phone number when it is filled: exactly nine digits. */
const PHONE_PATTERN = /^\d{9}$/;

type Field = keyof CheckoutValues;

/** The messages of each field, by the failing validator (spec 7). */
const MESSAGES: Record<Field, Record<string, string>> = {
  firstName: {
    required: 'First name is required',
    minlength: 'First name must be at least 2 characters',
  },
  lastName: {
    required: 'Last name is required',
    minlength: 'Last name must be at least 2 characters',
  },
  email: { required: 'Email is required', pattern: 'Enter a valid email address' },
  confirmEmail: { required: 'Confirm email is required', mismatch: 'Email addresses do not match' },
  phone: { pattern: 'Phone number must be exactly 9 digits' },
  terms: { required: 'You must accept the terms and conditions' },
};

/** Confirm email must equal Email as typed, whether or not Email itself is valid (spec 7). */
function matchesEmail(control: AbstractControl): ValidationErrors | null {
  const email = control.parent?.get('email')?.value;
  return control.value === email ? null : { mismatch: true };
}

function emptyValues(): CheckoutValues {
  return {
    firstName: '',
    lastName: '',
    email: '',
    confirmEmail: '',
    phone: '',
    terms: false,
  };
}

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
  private readonly toast = inject(Toast);
  private readonly bookings = inject(BookingStore);

  /** The values restored from the booking, or empty for a new booking (spec 7.1). */
  private readonly saved: CheckoutValues = {
    ...emptyValues(),
    ...this.bookings.booking()?.checkout,
  };

  readonly form = new FormGroup({
    firstName: new FormControl(this.saved.firstName, {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    lastName: new FormControl(this.saved.lastName, {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    email: new FormControl(this.saved.email, {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(EMAIL_PATTERN)],
    }),
    confirmEmail: new FormControl(this.saved.confirmEmail, {
      nonNullable: true,
      validators: [Validators.required, matchesEmail],
    }),
    phone: new FormControl(this.saved.phone, {
      nonNullable: true,
      validators: [Validators.pattern(PHONE_PATTERN)],
    }),
    terms: new FormControl(this.saved.terms, {
      nonNullable: true,
      validators: [Validators.requiredTrue],
    }),
  });

  /** True while the payment request is in flight (spec 7.2). */
  readonly submitting = signal(false);

  readonly total = computed(() => formatPrice(totalPrice(this.bookings.seats())));
  readonly payLabel = computed(() => (this.submitting() ? 'Processing…' : `Pay ${this.total()}`));

  constructor() {
    // The confirm check depends on Email, so it is re-evaluated whenever Email changes.
    // The initial check runs here too, because restored values were validated without a parent.
    const { email, confirmEmail } = this.form.controls;
    email.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => confirmEmail.updateValueAndValidity({ emitEvent: false }));
    confirmEmail.updateValueAndValidity({ emitEvent: false });

    // Every change is kept in the booking, so the values survive navigation and reloads.
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.bookings.setCheckout(this.form.getRawValue()));
  }

  /** The message of a field, shown once the field has been left (spec 7); `null` when none. */
  error(field: Field): string | null {
    const control = this.form.controls[field];
    if (!control.touched || control.valid) {
      return null;
    }
    const errors = control.errors ?? {};
    const key = 'required' in errors ? 'required' : Object.keys(errors)[0];
    return MESSAGES[field][key] ?? null;
  }

  /** The checkbox counts as left once it has been toggled (spec 7). */
  termsToggled(): void {
    this.form.controls.terms.markAsTouched();
  }

  back(): void {
    const screeningId = this.bookings.booking()?.screeningId;
    void this.router.navigateByUrl(`/screenings/${screeningId}/summary`);
  }

  /** Sends the reservation when the form is valid; a failure keeps the form as it is. */
  pay(): void {
    this.form.markAllAsTouched();
    const booking = this.bookings.booking();
    if (this.form.invalid) {
      this.toast.show('The form contains errors');
      return;
    }
    if (booking === null) {
      return;
    }

    const values = this.form.getRawValue();
    const reservation: NewReservation = {
      screeningId: booking.screeningId,
      seats: sortUnits(booking.seats).flatMap(unitSeatIds),
      customer: {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone,
      },
      totalPrice: totalPrice(booking.seats),
    };

    this.submitting.set(true);
    this.api.createReservation(reservation).subscribe({
      next: () => {
        this.bookings.markPaid(values.email);
        void this.router.navigateByUrl('/confirmation');
      },
      error: () => {
        this.submitting.set(false);
        this.toast.show('Payment failed. Please try again.');
      },
    });
  }
}
