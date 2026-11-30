import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, map, switchMap } from 'rxjs';
import { BookingService } from '../booking';
import { CinemaApi } from '../cinema-api';
import { NewReservation } from '../models';
import { cellPrice, formatPrice } from '../pricing';
import { ScreeningPage, loadScreeningPage } from '../screening-page';
import { cellSeatIds, isCellSelected } from '../seat-selection/auditorium';
import { ToastService } from '../toast/toast';
import {
  CHECKOUT_FIELDS,
  CheckoutErrors,
  CheckoutField,
  CheckoutForm,
  EMPTY_CHECKOUT_FORM,
  TextField,
  hasErrors,
  validateCheckoutForm,
} from './checkout-form';

@Component({
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  selector: 'app-checkout',
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly api = inject(CinemaApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly bookingService = inject(BookingService);

  /** The screening and its movie; an unknown or unloadable screening redirects to `/`. */
  readonly page = toSignal<ScreeningPage | undefined>(
    this.route.paramMap.pipe(
      map((params) => Number(params.get('id'))),
      switchMap((id) =>
        loadScreeningPage(this.api, id).pipe(
          catchError(() => {
            this.router.navigateByUrl('/', { replaceUrl: true });
            return EMPTY;
          }),
        ),
      ),
    ),
  );

  /** Identifiers of the seats in the booking. */
  private readonly selectedIds = signal<ReadonlySet<string>>(
    new Set(this.bookingService.read()?.seats ?? []),
  );

  /** The checkout values, restored from the booking. */
  readonly values = signal<CheckoutForm>(this.bookingService.read()?.form ?? EMPTY_CHECKOUT_FORM);

  /** Fields the customer has left; messages are shown only for these. */
  private readonly left = signal<ReadonlySet<CheckoutField>>(new Set());

  readonly errors = computed<CheckoutErrors>(() => validateCheckoutForm(this.values()));

  /** True while a payment request is in flight. */
  readonly paying = signal(false);

  /** Selected seats and couches, ordered by row and then by column. */
  private readonly selectedCells = computed(() =>
    (this.page()?.rows ?? []).flatMap((row) =>
      row.cells.filter((cell) => isCellSelected(cell, this.selectedIds())),
    ),
  );

  readonly total = computed(() =>
    this.selectedCells().reduce((sum, cell) => sum + cellPrice(cell), 0),
  );

  readonly formatPrice = formatPrice;

  /** The message of a field, shown only once the field has been left. */
  visibleError(field: CheckoutField): string | undefined {
    return this.left().has(field) ? this.errors()[field] : undefined;
  }

  setText(field: TextField, event: Event): void {
    this.update({ [field]: (event.target as HTMLInputElement).value });
  }

  setTerms(checked: boolean): void {
    this.update({ terms: checked });
    this.markLeft('terms');
  }

  markLeft(field: CheckoutField): void {
    this.left.update((fields) => new Set([...fields, field]));
  }

  back(): void {
    const page = this.page();
    if (page) {
      this.router.navigateByUrl(`/screenings/${page.screening.id}/summary`);
    }
  }

  /**
   * Pays for the booking. An invalid form shows every message and sends nothing; a valid one
   * sends the reservation and opens the confirmation on success, or stays here with a toast.
   */
  pay(): void {
    const page = this.page();
    if (!page || this.paying()) {
      return;
    }
    this.left.set(new Set(CHECKOUT_FIELDS));
    if (hasErrors(this.errors())) {
      this.toast.show('The form contains errors');
      return;
    }

    const form = this.values();
    const reservation: NewReservation = {
      screeningId: page.screening.id,
      seats: this.selectedCells().flatMap(cellSeatIds),
      customer: {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
      },
      totalPrice: this.total(),
    };
    this.paying.set(true);
    this.api.createReservation(reservation).subscribe({
      next: () => {
        this.bookingService.update({ paidEmail: form.email });
        this.paying.set(false);
        this.router.navigateByUrl('/confirmation');
      },
      error: () => {
        this.paying.set(false);
        this.toast.show('Payment failed. Please try again.');
      },
    });
  }

  private update(changes: Partial<CheckoutForm>): void {
    const next = { ...this.values(), ...changes };
    this.values.set(next);
    this.bookingService.update({ form: next });
  }
}
