import { Component, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Router } from '@angular/router';
import { ApiService } from '../api.service';
import { BookingService, CheckoutForm } from '../booking/booking.service';
import { ReservationRequest } from '../models';
import { bookingTotal, formatPrice } from '../pricing';
import { parseSeatId } from '../seat-selection/auditorium';
import { ToastService } from '../toast/toast.service';

/** A valid email address: no spaces or `@`, a dot in the domain with characters on both sides (section 7). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\d{9}$/;

const EMPTY_FORM: CheckoutForm = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

/** A validation error carrying the message shown for the field (section 7). */
function fail(message: string): ValidationErrors {
  return { message };
}

function nameValidator(label: string): ValidatorFn {
  return (control) => {
    const value = control.value as string;
    if (value === '') {
      return fail(`${label} is required`);
    }
    return value.length < 2 ? fail(`${label} must be at least 2 characters`) : null;
  };
}

const emailValidator: ValidatorFn = (control) => {
  const value = control.value as string;
  if (value === '') {
    return fail('Email is required');
  }
  return EMAIL_PATTERN.test(value) ? null : fail('Enter a valid email address');
};

const confirmEmailValidator: ValidatorFn = (control) => {
  const value = control.value as string;
  if (value === '') {
    return fail('Confirm email is required');
  }
  const email = control.parent?.get('email')?.value;
  return value === email ? null : fail('Email addresses do not match');
};

const phoneValidator: ValidatorFn = (control) => {
  const value = control.value as string;
  return value === '' || PHONE_PATTERN.test(value) ? null : fail('Phone number must be exactly 9 digits');
};

const termsValidator: ValidatorFn = (control) =>
  control.value === true ? null : fail('You must accept the terms and conditions');

/** Orders seat identifiers by row and then by column, the order the summary lists them in. */
function bySeatOrder(a: string, b: string): number {
  const first = parseSeatId(a);
  const second = parseSeatId(b);
  return first.row - second.row || first.column - second.column;
}

@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, MatButton, MatCheckbox, MatError, MatFormField, MatInput, MatLabel],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly booking = inject(BookingService);

  /** The `:id` route parameter, bound by `withComponentInputBinding()`. */
  readonly id = input.required<string>();

  /** Form values restored from the booking, so they survive going back and reloads (section 7.1). */
  private readonly saved = this.booking.current()?.form ?? EMPTY_FORM;

  /** Seat identifiers of the booking in summary order; a couch contributes both of its identifiers. */
  private readonly seats = [...(this.booking.current()?.seats ?? [])].sort(bySeatOrder);

  protected readonly total = bookingTotal(this.seats);

  protected readonly formatPrice = formatPrice;

  /** True while the payment request is in flight. */
  protected readonly submitting = signal(false);

  protected readonly form = new FormGroup({
    firstName: new FormControl(this.saved.firstName, {
      nonNullable: true,
      validators: [nameValidator('First name')],
    }),
    lastName: new FormControl(this.saved.lastName, {
      nonNullable: true,
      validators: [nameValidator('Last name')],
    }),
    email: new FormControl(this.saved.email, { nonNullable: true, validators: [emailValidator] }),
    confirmEmail: new FormControl(this.saved.confirmEmail, {
      nonNullable: true,
      validators: [confirmEmailValidator],
    }),
    phone: new FormControl(this.saved.phone, { nonNullable: true, validators: [phoneValidator] }),
    terms: new FormControl(this.saved.terms, { nonNullable: true, validators: [termsValidator] }),
  });

  constructor() {
    const { email, confirmEmail } = this.form.controls;
    // Confirm email is compared with Email, so it is checked again whenever Email changes.
    email.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => confirmEmail.updateValueAndValidity());
    // The confirmation was validated before it had a parent form; check it now that it has one.
    confirmEmail.updateValueAndValidity({ emitEvent: false });

    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.saveForm());
  }

  /**
   * The message to show for a field: only once the field has been left (section 7). Returns
   * `null` when the field is fine or has not been left yet.
   */
  protected messageOf(control: AbstractControl): string | null {
    if (!control.touched) {
      return null;
    }
    return (control.errors?.['message'] as string | undefined) ?? null;
  }

  /** `Back` returns to the summary with the booking intact. */
  protected back(): void {
    void this.router.navigate(['/screenings', this.id(), 'summary']);
  }

  /** Pays for the booking. An invalid form is only reported; a valid one is sent to the backend. */
  protected pay(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.show('The form contains errors');
      return;
    }

    const values = this.form.getRawValue();
    const request: ReservationRequest = {
      screeningId: Number(this.id()),
      seats: this.seats,
      customer: {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone,
      },
      totalPrice: this.total,
    };

    this.submitting.set(true);
    this.api.createReservation(request).subscribe({
      next: () => {
        const current = this.booking.current();
        if (current) {
          this.booking.save({ ...current, paidEmail: values.email });
        }
        void this.router.navigate(['/confirmation']);
      },
      error: () => {
        this.submitting.set(false);
        this.toast.show('Payment failed. Please try again.');
      },
    });
  }

  private saveForm(): void {
    const current = this.booking.current();
    if (current) {
      this.booking.save({ ...current, form: this.form.getRawValue() });
    }
  }
}
