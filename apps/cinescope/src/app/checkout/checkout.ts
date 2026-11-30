import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { BookingStore } from '../booking';
import { CinemaApi } from '../cinema-api';
import { buildAuditorium, cellIds } from '../seat-map/auditorium';
import { selectedCells } from '../seat-map/selection';
import { formatPrice, priceOf } from '../pricing';
import { ToastService } from '../toast';
import {
  CheckoutErrors,
  CheckoutField,
  CheckoutTextField,
  CheckoutValues,
  EMPTY_CHECKOUT_VALUES,
  validateCheckout,
} from './checkout-form';

const ALL_FIELDS: readonly CheckoutField[] = [
  'firstName',
  'lastName',
  'email',
  'confirmEmail',
  'phone',
  'terms',
];

@Component({
  selector: 'app-checkout',
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly bookings = inject(BookingStore);

  /** The booking in progress; the route guard guarantees it exists and is unpaid. */
  private readonly booking = this.bookings.read();

  /** Cells of the booking in summary order; a couch is one cell with two seat identifiers. */
  private readonly cells = selectedCells(buildAuditorium([]), new Set(this.booking?.seats ?? []));

  private readonly amount = this.cells.reduce((sum, cell) => sum + priceOf(cell), 0);

  /** Pay button label, e.g. `Pay 121.00 PLN`. */
  readonly payLabel = `Pay ${formatPrice(this.amount)}`;

  /** The form as typed; restored from the booking so that it survives a reload. */
  readonly values = signal<CheckoutValues>(this.booking?.checkout ?? EMPTY_CHECKOUT_VALUES);

  /** Fields the customer has left (the terms checkbox counts once toggled). */
  private readonly touched = signal<ReadonlySet<CheckoutField>>(new Set());

  private readonly errors = computed<CheckoutErrors>(() => validateCheckout(this.values()));

  readonly submitting = signal(false);

  /** Message of a field, shown only once the field has been left. */
  error(field: CheckoutField): string | undefined {
    return this.touched().has(field) ? this.errors()[field] : undefined;
  }

  onText(field: CheckoutTextField, event: Event): void {
    this.update({ [field]: (event.target as HTMLInputElement).value });
  }

  onTerms(accepted: boolean): void {
    this.update({ terms: accepted });
    this.touch('terms');
  }

  touch(field: CheckoutField): void {
    this.touched.update((fields) => new Set([...fields, field]));
  }

  back(): void {
    if (this.booking) {
      this.router.navigate(['/screenings', this.booking.screeningId, 'summary']);
    }
  }

  pay(): void {
    if (this.submitting() || !this.booking) {
      return;
    }
    this.touched.set(new Set(ALL_FIELDS));
    if (Object.keys(this.errors()).length > 0) {
      this.toast.show('The form contains errors');
      return;
    }

    const values = this.values();
    this.submitting.set(true);
    this.api
      .createReservation({
        screeningId: this.booking.screeningId,
        seats: this.cells.flatMap(cellIds),
        customer: {
          firstName: values.firstName,
          lastName: values.lastName,
          email: values.email,
          phone: values.phone,
        },
        totalPrice: this.amount,
      })
      .subscribe({
        next: () => {
          this.bookings.update({ paidEmail: values.email });
          this.router.navigate(['/confirmation']);
        },
        error: () => {
          this.submitting.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }

  private update(changes: Partial<CheckoutValues>): void {
    const next: CheckoutValues = { ...this.values(), ...changes };
    this.values.set(next);
    this.bookings.update({ checkout: next });
  }
}
