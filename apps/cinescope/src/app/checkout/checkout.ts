import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Booking, BookingService, CheckoutValues } from '../core/booking';
import { ToastService } from '../core/toast';
import { summaryItems, totalAmount } from '../summary/summary-items';
import { formatPrice } from '../seat-selection/pricing';
import {
  CHECKOUT_FIELDS,
  CheckoutField,
  EMPTY_CHECKOUT,
  checkoutErrors,
} from './checkout-rules';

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
  private readonly api = inject(ApiService);
  private readonly bookings = inject(BookingService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** The booking in progress; the route guard guarantees it exists with seats. */
  private readonly booking: Booking | null = this.bookings.current();
  private readonly items = summaryItems(this.booking?.seats ?? []);
  private readonly screeningId = this.booking?.screeningId;

  readonly total = totalAmount(this.items);

  /** The form, restored from the booking so that its values survive going back and reloads. */
  readonly form = new FormGroup({
    firstName: new FormControl(this.restored('firstName'), { nonNullable: true }),
    lastName: new FormControl(this.restored('lastName'), { nonNullable: true }),
    email: new FormControl(this.restored('email'), { nonNullable: true }),
    confirmEmail: new FormControl(this.restored('confirmEmail'), { nonNullable: true }),
    phone: new FormControl(this.restored('phone'), { nonNullable: true }),
    terms: new FormControl(this.restored('terms'), { nonNullable: true }),
  });

  /** The current values; signals so that the messages follow every change. */
  readonly values = signal<CheckoutValues>(this.form.getRawValue());

  readonly errors = computed(() => checkoutErrors(this.values()));

  /** Fields that have been left (or, for the terms checkbox, toggled), or all after a `Pay` click. */
  private readonly touched = signal<ReadonlySet<CheckoutField>>(new Set());

  /** The message of each field that is shown: it has been left and breaks its rule. */
  readonly messages = computed(() => {
    const errors = this.errors();
    const touched = this.touched();
    const shown: Partial<Record<CheckoutField, string>> = {};
    for (const field of CHECKOUT_FIELDS) {
      const message = errors[field];
      if (message !== undefined && touched.has(field)) {
        shown[field] = message;
      }
    }
    return shown;
  });

  readonly submitting = signal(false);

  readonly payLabel = computed(() =>
    this.submitting() ? 'Processing…' : `Pay ${formatPrice(this.total)}`,
  );

  constructor() {
    // Every change is kept in the booking as it is typed.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const values = this.form.getRawValue();
      this.values.set(values);
      this.bookings.update({ checkout: values });
    });
  }

  /** Marks a field as left, so that its message is shown from now on. */
  left(field: CheckoutField): void {
    this.touched.update((touched) => new Set([...touched, field]));
  }

  /** `Back` returns to the summary with the booking intact. */
  back(): void {
    if (this.screeningId !== undefined) {
      void this.router.navigate(['/screenings', this.screeningId, 'summary']);
    }
  }

  pay(): void {
    if (this.submitting()) {
      return;
    }
    const values = this.form.getRawValue();
    if (Object.keys(checkoutErrors(values)).length > 0) {
      this.touched.set(new Set(CHECKOUT_FIELDS));
      this.toast.show('The form contains errors');
      return;
    }
    if (this.booking === null || this.screeningId === undefined) {
      return;
    }

    this.submitting.set(true);
    this.api
      .createReservation({
        screeningId: this.screeningId,
        seats: this.items.flatMap((item) => item.identifiers),
        customer: {
          firstName: values.firstName,
          lastName: values.lastName,
          email: values.email,
          phone: values.phone,
        },
        totalPrice: this.total,
      })
      .subscribe({
        next: () => {
          this.bookings.update({ paidEmail: values.email });
          void this.router.navigate(['/confirmation']);
        },
        error: () => {
          this.submitting.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }

  private restored<K extends keyof CheckoutValues>(field: K): CheckoutValues[K] {
    return (this.booking?.checkout ?? EMPTY_CHECKOUT)[field];
  }
}
