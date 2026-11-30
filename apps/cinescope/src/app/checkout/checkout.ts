import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { BookingStore, CheckoutValues } from '../booking';
import { CinemaApi, ReservationRequest } from '../cinema-api';
import { formatPrice, priceOf } from '../pricing';
import { selectedItems, seatIdsOf } from '../seat-map/auditorium';
import { Toast } from '../toast';

/** A valid email: characters without spaces or `@`, `@`, then a domain with a dot between two characters. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** A phone number when filled: exactly 9 digits. */
const PHONE_PATTERN = /^[0-9]{9}$/;

/** Messages of a field: `required` for an empty required field, `rule` for a value breaking its rule. */
const MESSAGES: Record<keyof CheckoutValues, { required?: string; rule: string }> = {
  firstName: {
    required: 'First name is required',
    rule: 'First name must be at least 2 characters',
  },
  lastName: { required: 'Last name is required', rule: 'Last name must be at least 2 characters' },
  email: { required: 'Email is required', rule: 'Enter a valid email address' },
  confirmEmail: { required: 'Confirm email is required', rule: 'Email addresses do not match' },
  phone: { rule: 'Phone number must be exactly 9 digits' },
  terms: { rule: 'You must accept the terms and conditions' },
};

/** The message shown for a field with the given validation errors, or `null` when there is none. */
export function fieldMessage(
  field: keyof CheckoutValues,
  errors: ValidationErrors | null,
): string | null {
  if (!errors) {
    return null;
  }
  const { required, rule } = MESSAGES[field];
  return errors['required'] !== undefined && required !== undefined ? required : rule;
}

/** Confirm email must equal the email as typed, whether or not the email itself is valid. */
function matchesEmail(email: AbstractControl): ValidatorFn {
  return (control) => (control.value === email.value ? null : { mismatch: true });
}

function buildForm(saved: CheckoutValues | undefined) {
  const email = new FormControl(saved?.email ?? '', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(EMAIL_PATTERN)],
  });
  const confirmEmail = new FormControl(saved?.confirmEmail ?? '', {
    nonNullable: true,
    validators: [Validators.required, matchesEmail(email)],
  });
  // The confirmation is re-checked whenever the email changes.
  email.valueChanges.subscribe(() => confirmEmail.updateValueAndValidity());

  return new FormGroup({
    firstName: new FormControl(saved?.firstName ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    lastName: new FormControl(saved?.lastName ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    email,
    confirmEmail,
    phone: new FormControl(saved?.phone ?? '', {
      nonNullable: true,
      validators: [Validators.pattern(PHONE_PATTERN)],
    }),
    terms: new FormControl(saved?.terms ?? false, {
      nonNullable: true,
      validators: [Validators.requiredTrue],
    }),
  });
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
  private readonly booking = inject(BookingStore);
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);

  /** The form starts with the values saved in the booking; a new booking starts empty. */
  protected readonly form = buildForm(this.booking.booking()?.checkout);

  /** True while the reservation request is in flight. */
  protected readonly paying = signal(false);

  /** The selected seats and couches of the booking, ordered by row and then by column. */
  private readonly items = computed(() =>
    selectedItems(new Set(this.booking.booking()?.seats ?? [])),
  );

  private readonly totalAmount = computed(() =>
    this.items().reduce((amount, { row, cell }) => amount + priceOf(row, cell), 0),
  );

  protected readonly total = computed(() => formatPrice(this.totalAmount()));

  constructor() {
    // Every value is saved in the booking as it is typed.
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.booking.setCheckout(this.form.getRawValue()));
  }

  /** The message of a field, shown only once the field has been left. */
  protected message(field: keyof CheckoutValues): string | null {
    const control = this.form.controls[field];
    return control.touched ? fieldMessage(field, control.errors) : null;
  }

  /** Leaving the terms checkbox by toggling it counts as leaving the field. */
  protected termsToggled(): void {
    this.form.controls.terms.markAsTouched();
  }

  protected back(): void {
    void this.router.navigate(['/screenings', this.booking.booking()?.screeningId, 'summary']);
  }

  protected async pay(): Promise<void> {
    if (this.paying()) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.show('The form contains errors');
      return;
    }
    const bookingInProgress = this.booking.booking();
    if (!bookingInProgress) {
      return;
    }

    const values = this.form.getRawValue();
    const request: ReservationRequest = {
      screeningId: bookingInProgress.screeningId,
      seats: this.items().flatMap(({ row, cell }) => seatIdsOf(row, cell)),
      customer: {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone,
      },
      totalPrice: this.totalAmount(),
    };

    this.paying.set(true);
    try {
      await this.api.createReservation(request);
    } catch {
      this.paying.set(false);
      this.toast.show('Payment failed. Please try again.');
      return;
    }
    this.booking.markPaid(values.email);
    await this.router.navigate(['/confirmation']);
  }
}
