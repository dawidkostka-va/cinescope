import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { BookingStore, CustomerDetails } from '../booking/booking';
import { formatPrice, ticketsOf } from '../booking/tickets';
import { CinemaApi } from '../cinema-api';
import { NewReservation } from '../cinema.models';
import { Toaster } from '../toast/toast';
import { DETAILS_FIELDS, detailErrors, DetailsField, EMPTY_DETAILS, hasErrors } from './customer-details';

@Component({
  selector: 'app-checkout',
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly router = inject(Router);
  private readonly api = inject(CinemaApi);
  private readonly store = inject(BookingStore);
  private readonly toaster = inject(Toaster);

  /** The booking in progress; the route guard guarantees it exists. */
  private readonly booking = this.store.get();

  private readonly total = ticketsOf(new Set(this.booking?.seats ?? [])).reduce((sum, ticket) => sum + ticket.price, 0);

  protected readonly payLabel = `Pay ${formatPrice(this.total)}`;

  /** Values restored from the booking, so they survive going back and reloading. */
  private readonly saved: CustomerDetails = this.booking?.details ?? EMPTY_DETAILS;

  protected readonly form = new FormGroup({
    firstName: new FormControl(this.saved.firstName, { nonNullable: true }),
    lastName: new FormControl(this.saved.lastName, { nonNullable: true }),
    email: new FormControl(this.saved.email, { nonNullable: true }),
    confirmEmail: new FormControl(this.saved.confirmEmail, { nonNullable: true }),
    phone: new FormControl(this.saved.phone, { nonNullable: true }),
    terms: new FormControl(this.saved.terms, { nonNullable: true }),
  });

  private readonly values = signal<CustomerDetails>(this.saved);

  /** Fields the customer has left (or toggled, for the terms); messages are shown only for these. */
  private readonly touched = signal<ReadonlySet<DetailsField>>(new Set());

  protected readonly processing = signal(false);

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const details = this.form.getRawValue();
      this.values.set(details);
      this.store.update({ details });
    });
  }

  /** The message to show for a field, if it has been left and is invalid. */
  protected shownError(field: DetailsField): string | undefined {
    return this.touched().has(field) ? detailErrors(this.values())[field] : undefined;
  }

  protected touch(field: DetailsField): void {
    this.touched.update((fields) => new Set([...fields, field]));
  }

  protected onBack(): void {
    if (this.booking !== null) {
      void this.router.navigate(['/screenings', this.booking.screeningId, 'summary']);
    }
  }

  protected onPay(): void {
    const details = this.values();
    this.touched.set(new Set(DETAILS_FIELDS));
    if (hasErrors(detailErrors(details))) {
      this.toaster.show('The form contains errors');
      return;
    }

    const booking = this.store.get();
    if (booking === null) {
      return;
    }
    const reservation: NewReservation = {
      screeningId: booking.screeningId,
      seats: ticketsOf(new Set(booking.seats)).flatMap((ticket) => ticket.seatIds),
      customer: {
        firstName: details.firstName,
        lastName: details.lastName,
        email: details.email,
        phone: details.phone,
      },
      totalPrice: this.total,
    };

    this.processing.set(true);
    this.api.createReservation(reservation).subscribe({
      next: () => {
        this.store.update({ paidEmail: details.email });
        void this.router.navigate(['/confirmation']);
      },
      error: () => {
        this.processing.set(false);
        this.toaster.show('Payment failed. Please try again.');
      },
    });
  }
}
