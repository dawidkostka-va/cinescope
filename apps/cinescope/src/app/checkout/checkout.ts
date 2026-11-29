import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Booking, CheckoutDetails, EMPTY_DETAILS, loadBooking, saveBooking } from '../booking';
import { CinemaApi } from '../cinema-api';
import { TOAST_DURATION_MS, ToastMessage } from '../toast';
import { formatPrice, ticketsOf } from '../tickets';

/** A valid email: text without spaces or `@`, `@`, a domain with a dot between two parts. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[0-9]{9}$/;

type TextField = 'firstName' | 'lastName' | 'email' | 'confirmEmail' | 'phone';
type FieldName = TextField | 'terms';

/** Labels without the asterisk, used in `<Label> is required`. */
const LABELS: Record<TextField, string> = {
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  confirmEmail: 'Confirm email',
  phone: 'Phone number',
};

/** Message per validator error key (section 7). */
const MESSAGES: Record<FieldName, Record<string, string>> = {
  firstName: { minlength: 'First name must be at least 2 characters' },
  lastName: { minlength: 'Last name must be at least 2 characters' },
  email: { pattern: 'Enter a valid email address' },
  confirmEmail: { mismatch: 'Email addresses do not match' },
  phone: { pattern: 'Phone number must be exactly 9 digits' },
  terms: { required: 'You must accept the terms and conditions' },
};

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

  /** The booking in progress; the route guard guarantees it is unpaid and has seats. */
  private readonly booking = signal<Booking | null>(loadBooking());

  protected readonly tickets = computed(() => ticketsOf(this.booking()?.seats ?? []));

  protected readonly total = computed(() =>
    this.tickets().reduce((sum, ticket) => sum + ticket.price, 0),
  );

  protected readonly formatPrice = formatPrice;

  /** True while `POST /reservations` is in flight. */
  protected readonly paying = signal(false);

  private readonly saved: CheckoutDetails = this.booking()?.details ?? EMPTY_DETAILS;

  // Declared before the form: the confirm email validator reads the email control.
  private readonly email = new FormControl(this.saved.email, {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(EMAIL)],
  });

  private readonly confirmEmail = new FormControl(this.saved.confirmEmail, {
    nonNullable: true,
    validators: [
      Validators.required,
      (control) => (control.value === this.email.value ? null : { mismatch: true }),
    ],
  });

  protected readonly form = new FormGroup({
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
    phone: new FormControl(this.saved.phone, {
      nonNullable: true,
      validators: [Validators.pattern(PHONE)],
    }),
    terms: new FormControl(this.saved.terms, {
      nonNullable: true,
      validators: [Validators.requiredTrue],
    }),
  });

  constructor() {
    // Every change is kept in the booking, so the values survive navigation and reloads.
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.update({ details: this.form.getRawValue() }));

    // The confirm email check depends on the email value as well.
    this.email.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.confirmEmail.updateValueAndValidity());
  }

  /** The message of a field, shown once the field has been left; `null` when none applies. */
  protected messageFor(name: FieldName): string | null {
    const control = this.form.controls[name];
    if (!control.touched || control.valid) {
      return null;
    }
    const errors = control.errors ?? {};
    if (name !== 'terms' && errors['required']) {
      return `${LABELS[name]} is required`;
    }
    const key = Object.keys(MESSAGES[name]).find((errorKey) => errorKey in errors);
    return key === undefined ? null : MESSAGES[name][key];
  }

  protected pay(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast('The form contains errors');
      return;
    }
    const booking = this.booking();
    if (!booking) {
      return;
    }

    const details = this.form.getRawValue();
    this.paying.set(true);
    this.api
      .createReservation({
        screeningId: booking.screeningId,
        seats: this.tickets().flatMap((ticket) => ticket.ids),
        customer: {
          firstName: details.firstName,
          lastName: details.lastName,
          email: details.email,
          phone: details.phone,
        },
        totalPrice: this.total(),
      })
      .subscribe({
        next: () => {
          this.update({ paid: true, email: details.email });
          void this.router.navigate(['/confirmation']);
        },
        error: () => {
          this.paying.set(false);
          this.toast('Payment failed. Please try again.');
        },
      });
  }

  protected back(): void {
    const booking = this.booking();
    if (booking) {
      void this.router.navigate(['/screenings', booking.screeningId, 'summary']);
    }
  }

  /** Stores the changed fields of the booking and keeps the signal in step. */
  private update(patch: Partial<Booking>): void {
    const current = this.booking();
    if (!current) {
      return;
    }
    const booking: Booking = { ...current, ...patch };
    saveBooking(booking);
    this.booking.set(booking);
  }

  private toast(message: string): void {
    this.snackBar.openFromComponent(ToastMessage, {
      data: { message },
      duration: TOAST_DURATION_MS,
    });
  }
}
