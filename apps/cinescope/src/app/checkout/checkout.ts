import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { Api } from '../api';
import { Booking, CheckoutValues, loadBooking, saveBooking } from '../booking';
import { NewReservation } from '../models';
import { showToast } from '../toast/toast';
import { formatPrice, ticketsOf } from '../tickets';

type TextField = 'firstName' | 'lastName' | 'email' | 'confirmEmail' | 'phone';

/** Label and failing-rule message of each text field (section 7). The required message is built from the label. */
const TEXT_FIELDS: Record<TextField, { label: string; rule: string }> = {
  firstName: { label: 'First name', rule: 'First name must be at least 2 characters' },
  lastName: { label: 'Last name', rule: 'Last name must be at least 2 characters' },
  email: { label: 'Email', rule: 'Enter a valid email address' },
  confirmEmail: { label: 'Confirm email', rule: 'Email addresses do not match' },
  phone: { label: 'Phone number', rule: 'Phone number must be exactly 9 digits' },
};

const TERMS_MESSAGE = 'You must accept the terms and conditions';

/** An address of characters without spaces or `@`, one `@`, and a domain with a dot that has characters on both sides. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\d{9}$/;

/** Empty is allowed; the phone number is optional. */
function emailFormat(control: AbstractControl): ValidationErrors | null {
  return control.value === '' || EMAIL_PATTERN.test(control.value) ? null : { email: true };
}

function phoneFormat(control: AbstractControl): ValidationErrors | null {
  return control.value === '' || PHONE_PATTERN.test(control.value) ? null : { phone: true };
}

/** The message for a text field: the required message when empty, otherwise its failing rule. */
function fieldError(field: TextField, control: AbstractControl): string | null {
  const errors = control.errors;
  if (!errors) {
    return null;
  }
  return 'required' in errors ? `${TEXT_FIELDS[field].label} is required` : TEXT_FIELDS[field].rule;
}

const EMPTY_VALUES: CheckoutValues = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

@Component({
  selector: 'app-checkout',
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id') ?? '')),
    { requireSync: true },
  );

  /** The booking in progress; the route guard guarantees it exists for this screening. */
  private readonly booking: Booking | null = loadBooking();
  private readonly saved: CheckoutValues = this.booking?.form ?? EMPTY_VALUES;

  readonly total = ticketsOf(this.booking?.seats ?? []).reduce((sum, ticket) => sum + ticket.price, 0);
  readonly paying = signal(false);
  readonly payLabel = computed(() => (this.paying() ? 'Processing…' : `Pay ${formatPrice(this.total)}`));

  private readonly email = new FormControl(this.saved.email, {
    nonNullable: true,
    validators: [Validators.required, emailFormat],
  });

  private readonly confirmEmail = new FormControl(this.saved.confirmEmail, {
    nonNullable: true,
    validators: [
      Validators.required,
      (control: AbstractControl) => (control.value === this.email.value ? null : { mismatch: true }),
    ],
  });

  readonly form = new FormGroup({
    firstName: new FormControl(this.saved.firstName, {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    lastName: new FormControl(this.saved.lastName, {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    email: this.email,
    confirmEmail: this.confirmEmail,
    phone: new FormControl(this.saved.phone, { nonNullable: true, validators: [phoneFormat] }),
    terms: new FormControl(this.saved.terms, { nonNullable: true, validators: [Validators.requiredTrue] }),
  });

  constructor() {
    // The Confirm email check depends on Email, so it is re-evaluated whenever Email changes.
    this.email.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.confirmEmail.updateValueAndValidity());

    // Every change is kept in the booking so the values survive navigation and reloads (section 7.1).
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const booking = loadBooking();
      if (booking) {
        saveBooking({ ...booking, form: this.form.getRawValue() });
      }
    });
  }

  /** The message shown for a text field, or null when it is valid. */
  textError(field: TextField): string | null {
    return fieldError(field, this.form.controls[field]);
  }

  /** The terms message, shown once the checkbox has been toggled. */
  termsError(): string | null {
    const terms = this.form.controls.terms;
    return terms.touched && terms.invalid ? TERMS_MESSAGE : null;
  }

  onTermsChange(): void {
    this.form.controls.terms.markAsTouched();
  }

  /** `Back` returns to the summary with the booking intact. */
  back(): void {
    void this.router.navigateByUrl(`/screenings/${this.id()}/summary`);
  }

  /** `Pay` sends the reservation; on success the booking is paid and the confirmation opens. */
  pay(): void {
    if (this.paying()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      showToast(this.snackBar, 'The form contains errors');
      return;
    }
    const booking = this.booking;
    if (!booking) {
      return;
    }
    const values = this.form.getRawValue();
    const reservation: NewReservation = {
      screeningId: booking.screeningId,
      seats: ticketsOf(booking.seats).flatMap((ticket) => ticket.ids),
      customer: {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone,
      },
      totalPrice: this.total,
    };

    this.paying.set(true);
    this.api.createReservation(reservation).subscribe({
      next: () => {
        const current = loadBooking();
        if (current) {
          saveBooking({ ...current, form: values, paid: { email: values.email } });
        }
        void this.router.navigateByUrl('/confirmation');
      },
      error: () => {
        this.paying.set(false);
        showToast(this.snackBar, 'Payment failed. Please try again.');
      },
    });
  }
}
