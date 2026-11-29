import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../api';
import { BookingService, CheckoutValues, bookingItems } from '../booking';
import { ReservationRequest } from '../models';
import { formatPrice } from '../seats';
import { ToastService } from '../toast';

type TextField = 'firstName' | 'lastName' | 'email' | 'confirmEmail' | 'phone';
type Field = TextField | 'terms';

const EMPTY_VALUES: CheckoutValues = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

const ALL_TOUCHED: Record<Field, boolean> = {
  firstName: true,
  lastName: true,
  email: true,
  confirmEmail: true,
  phone: true,
  terms: true,
};

const NOT_TOUCHED: Record<Field, boolean> = {
  firstName: false,
  lastName: false,
  email: false,
  confirmEmail: false,
  phone: false,
  terms: false,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\d{9}$/;

/** Message of a required name field, or null when it is valid. */
function nameError(value: string, label: string): string | null {
  if (value === '') {
    return `${label} is required`;
  }
  return value.length < 2 ? `${label} must be at least 2 characters` : null;
}

function emailError(email: string): string | null {
  if (email === '') {
    return 'Email is required';
  }
  return EMAIL_PATTERN.test(email) ? null : 'Enter a valid email address';
}

function confirmEmailError(confirmEmail: string, email: string): string | null {
  if (confirmEmail === '') {
    return 'Confirm email is required';
  }
  return confirmEmail === email ? null : 'Email addresses do not match';
}

function phoneError(phone: string): string | null {
  return phone === '' || PHONE_PATTERN.test(phone) ? null : 'Phone number must be exactly 9 digits';
}

function termsError(terms: boolean): string | null {
  return terms ? null : 'You must accept the terms and conditions';
}

/** The message of every field for the given values; null for a valid field. */
function validate(values: CheckoutValues): Record<Field, string | null> {
  return {
    firstName: nameError(values.firstName, 'First name'),
    lastName: nameError(values.lastName, 'Last name'),
    email: emailError(values.email),
    confirmEmail: confirmEmailError(values.confirmEmail, values.email),
    phone: phoneError(values.phone),
    terms: termsError(values.terms),
  };
}

@Component({
  selector: 'app-checkout',
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Checkout {
  private readonly api = inject(ApiService);
  private readonly bookings = inject(BookingService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  private readonly screeningId = Number(this.route.snapshot.paramMap.get('id'));

  /** The booking is guaranteed by the route guard; its seats do not change on this screen. */
  private readonly items = bookingItems(this.bookings.read()?.seats ?? []);
  private readonly total = this.items.reduce((sum, item) => sum + item.price, 0);

  readonly payLabel = `Pay ${formatPrice(this.total)}`;

  /** The values typed so far, restored from the booking. */
  readonly values = signal<CheckoutValues>(this.bookings.read()?.customer ?? EMPTY_VALUES);

  /** Fields that have been left, or toggled for the terms checkbox. */
  private readonly touched = signal<Record<Field, boolean>>(NOT_TOUCHED);

  private readonly errors = computed(() => validate(this.values()));

  readonly submitting = signal(false);

  /** The message of a field, shown only once the field has been left. */
  message(field: Field): string | null {
    return this.touched()[field] ? this.errors()[field] : null;
  }

  onInput(field: TextField, event: Event): void {
    this.patch({ [field]: (event.target as HTMLInputElement).value });
  }

  /** Returns to the summary with the booking intact. */
  back(): void {
    void this.router.navigate(['/screenings', this.screeningId, 'summary']);
  }

  setTerms(checked: boolean): void {
    this.touch('terms');
    this.patch({ terms: checked });
  }

  touch(field: Field): void {
    this.touched.update((current) => ({ ...current, [field]: true }));
  }

  /** Sends the reservation; an invalid form only shows its messages. */
  pay(): void {
    if (this.submitting()) {
      return;
    }
    this.touched.set(ALL_TOUCHED);
    if (Object.values(this.errors()).some((error) => error !== null)) {
      this.toast.show('The form contains errors');
      return;
    }

    const values = this.values();
    const reservation: ReservationRequest = {
      screeningId: this.screeningId,
      seats: this.items.flatMap((item) => item.ids),
      customer: {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone,
      },
      totalPrice: this.total,
    };

    this.submitting.set(true);
    this.api.createReservation(reservation).subscribe({
      next: () => {
        this.bookings.markPaid(this.screeningId, values.email);
        void this.router.navigate(['/confirmation']);
      },
      error: () => {
        this.submitting.set(false);
        this.toast.show('Payment failed. Please try again.');
      },
    });
  }

  /** Updates the values and keeps them in the booking as they are typed. */
  private patch(changes: Partial<CheckoutValues>): void {
    const next = { ...this.values(), ...changes };
    this.values.set(next);
    this.bookings.setCustomer(this.screeningId, next);
  }
}
