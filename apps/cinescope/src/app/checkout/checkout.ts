import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { BookingStore, CheckoutValues, emptyCheckout } from '../booking/booking-store';
import { CheckoutErrors, CheckoutField, hasErrors, validateCheckout } from '../booking/checkout-form';
import { bookingTotal, formatPrice, ticketsOf } from '../booking/tickets';
import { CinemaApi } from '../cinema-api';
import { NewReservation } from '../cinema.model';
import { Toast } from '../toast/toast';

type TextField = 'firstName' | 'lastName' | 'email' | 'confirmEmail' | 'phone';

const ALL_FIELDS: CheckoutField[] = ['firstName', 'lastName', 'email', 'confirmEmail', 'phone', 'termsAccepted'];

function inputValue(event: Event): string {
  return (event.target as HTMLInputElement).value;
}

@Component({
  selector: 'app-checkout',
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly api = inject(CinemaApi);
  private readonly bookingStore = inject(BookingStore);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);

  /** The form values, starting from the ones kept in the booking; every change is saved to the booking. */
  protected readonly values = signal<CheckoutValues>(this.bookingStore.booking()?.checkout ?? emptyCheckout());

  /** Fields that have been left at least once. Not saved: a restored form shows no messages. */
  private readonly touched = signal<Record<CheckoutField, boolean>>(this.untouched());

  private readonly errors = computed<CheckoutErrors>(() => validateCheckout(this.values()));

  protected readonly submitting = signal(false);

  protected readonly total = computed(() => formatPrice(bookingTotal(this.bookingStore.booking()?.seats ?? [])));

  /** The message of a field, shown only once the field has been left. */
  protected errorOf(field: CheckoutField): string | undefined {
    return this.touched()[field] ? this.errors()[field] : undefined;
  }

  protected typed(field: TextField, event: Event): void {
    this.update({ ...this.values(), [field]: inputValue(event) });
  }

  protected blurred(field: CheckoutField): void {
    this.touched.update((touched) => ({ ...touched, [field]: true }));
  }

  protected termsToggled(accepted: boolean): void {
    this.blurred('termsAccepted');
    this.update({ ...this.values(), termsAccepted: accepted });
  }

  /** Returns to the summary; the booking, form values included, stays as it is. */
  protected back(): void {
    const screeningId = this.bookingStore.booking()?.screeningId;
    if (screeningId !== undefined) {
      void this.router.navigate(['/screenings', screeningId, 'summary']);
    }
  }

  /** Sends the reservation. An invalid form is not sent; it shows every message instead. */
  protected pay(): void {
    if (this.submitting()) {
      return;
    }
    this.touched.set(this.allTouched());

    const booking = this.bookingStore.booking();
    if (!booking) {
      return;
    }
    if (hasErrors(this.errors())) {
      this.toast.show('The form contains errors');
      return;
    }

    const values = this.values();
    const reservation: NewReservation = {
      screeningId: booking.screeningId,
      // Summary order; a couch contributes both of its seats.
      seats: ticketsOf(booking.seats).flatMap((ticket) => ticket.seatIds),
      customer: {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone,
      },
      totalPrice: bookingTotal(booking.seats),
    };

    this.submitting.set(true);
    this.api.createReservation(reservation).subscribe({
      next: () => {
        this.bookingStore.markPaid(values.email);
        void this.router.navigate(['/confirmation']);
      },
      error: () => {
        this.submitting.set(false);
        this.toast.show('Payment failed. Please try again.');
      },
    });
  }

  private update(values: CheckoutValues): void {
    this.values.set(values);
    this.bookingStore.setCheckout(values);
  }

  private untouched(): Record<CheckoutField, boolean> {
    return Object.fromEntries(ALL_FIELDS.map((field) => [field, false])) as Record<CheckoutField, boolean>;
  }

  private allTouched(): Record<CheckoutField, boolean> {
    return Object.fromEntries(ALL_FIELDS.map((field) => [field, true])) as Record<CheckoutField, boolean>;
  }
}
