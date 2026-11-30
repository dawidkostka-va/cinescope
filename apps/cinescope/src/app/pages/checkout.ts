import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { BookingService, EMPTY_FORM } from '../core/booking.service';
import { CheckoutForm } from '../core/models';
import { FieldName, fieldError, formatPrice, itemSeatIds } from '../core/util';
import { ToastService } from '../core/toast.service';

const FIELDS: FieldName[] = ['firstName', 'lastName', 'email', 'confirmEmail', 'phone', 'terms'];

@Component({
  selector: 'app-checkout',
  imports: [MatButton, MatCheckbox, MatFormFieldModule, MatInputModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly bookingService = inject(BookingService);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly form = signal<CheckoutForm>({
    ...EMPTY_FORM,
    ...this.bookingService.booking()?.form,
  });
  protected readonly touched = signal<Partial<Record<FieldName, boolean>>>({});
  protected readonly processing = signal(false);
  protected readonly payLabel = computed(() =>
    this.processing() ? 'Processing…' : `Pay ${formatPrice(this.bookingService.total())}`,
  );

  protected readonly errors = computed(() => {
    const form = this.form();
    const touched = this.touched();
    const result: Partial<Record<FieldName, string>> = {};
    for (const field of FIELDS) {
      const message = touched[field] ? fieldError(field, form) : null;
      if (message) result[field] = message;
    }
    return result;
  });

  protected setText(field: Exclude<FieldName, 'terms'>, value: string): void {
    this.update({ ...this.form(), [field]: value });
  }

  protected setTerms(checked: boolean): void {
    this.touch('terms');
    this.update({ ...this.form(), terms: checked });
  }

  protected touch(field: FieldName): void {
    if (!this.touched()[field]) this.touched.update((t) => ({ ...t, [field]: true }));
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.id, 'summary']);
  }

  protected pay(): void {
    if (this.processing()) return;
    const form = this.form();
    if (FIELDS.some((field) => fieldError(field, form))) {
      this.touched.set(Object.fromEntries(FIELDS.map((f) => [f, true])));
      this.toast.show('The form contains errors');
      return;
    }
    this.processing.set(true);
    this.api
      .reserve({
        screeningId: Number(this.id),
        seats: this.bookingService.items().flatMap(itemSeatIds),
        customer: {
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          phone: form.phone,
        },
        totalPrice: this.bookingService.total(),
      })
      .subscribe({
        next: () => {
          this.bookingService.markPaid(form.email);
          this.router.navigateByUrl('/confirmation');
        },
        error: () => {
          this.processing.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }

  private update(form: CheckoutForm): void {
    this.form.set(form);
    this.bookingService.setForm(form);
  }
}
