import { Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { BookingService, emptyForm } from '../core/booking.service';
import { CheckoutForm } from '../core/models';
import { formatPrice } from '../core/seats';
import { ApiService } from '../core/api.service';
import { ToastService } from '../core/toast.service';

type Field = keyof CheckoutForm;
type TextField = Exclude<Field, 'terms'>;

const FIELDS: Field[] = ['firstName', 'lastName', 'email', 'confirmEmail', 'phone', 'terms'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validate(form: CheckoutForm): Record<Field, string | null> {
  return {
    firstName: !form.firstName
      ? 'First name is required'
      : form.firstName.length < 2
        ? 'First name must be at least 2 characters'
        : null,
    lastName: !form.lastName
      ? 'Last name is required'
      : form.lastName.length < 2
        ? 'Last name must be at least 2 characters'
        : null,
    email: !form.email ? 'Email is required' : !EMAIL_PATTERN.test(form.email) ? 'Enter a valid email address' : null,
    confirmEmail: !form.confirmEmail
      ? 'Confirm email is required'
      : form.confirmEmail !== form.email
        ? 'Email addresses do not match'
        : null,
    phone: form.phone && !/^\d{9}$/.test(form.phone) ? 'Phone number must be exactly 9 digits' : null,
    terms: form.terms ? null : 'You must accept the terms and conditions',
  };
}

@Component({
  selector: 'app-checkout-page',
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class CheckoutPage {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly bookingService = inject(BookingService);

  readonly id = input.required<string>();

  protected readonly form = signal<CheckoutForm>(this.bookingService.booking()?.form ?? emptyForm());
  private readonly touched = signal<Record<Field, boolean>>(this.untouched());
  protected readonly errors = computed(() => validate(this.form()));
  protected readonly paying = signal(false);
  protected readonly payLabel = computed(() =>
    this.paying() ? 'Processing…' : `Pay ${formatPrice(this.bookingService.total())}`,
  );

  private untouched(): Record<Field, boolean> {
    return Object.fromEntries(FIELDS.map((f) => [f, false])) as Record<Field, boolean>;
  }

  protected error(field: Field): string | null {
    return this.touched()[field] ? this.errors()[field] : null;
  }

  protected touch(field: Field): void {
    this.touched.update((t) => ({ ...t, [field]: true }));
  }

  protected setText(field: TextField, event: Event): void {
    this.update({ ...this.form(), [field]: (event.target as HTMLInputElement).value });
  }

  protected setTerms(checked: boolean): void {
    this.update({ ...this.form(), terms: checked });
    this.touch('terms');
  }

  private update(form: CheckoutForm): void {
    this.form.set(form);
    this.bookingService.updateForm(form);
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.id(), 'summary']);
  }

  protected pay(): void {
    if (this.paying()) return;
    const errors = this.errors();
    if (FIELDS.some((f) => errors[f])) {
      this.touched.set(Object.fromEntries(FIELDS.map((f) => [f, true])) as Record<Field, boolean>);
      this.toast.show('The form contains errors');
      return;
    }
    const f = this.form();
    this.paying.set(true);
    this.api
      .createReservation({
        screeningId: Number(this.id()),
        seats: this.bookingService.items().flatMap((item) => item.ids),
        customer: { firstName: f.firstName, lastName: f.lastName, email: f.email, phone: f.phone },
        totalPrice: this.bookingService.total(),
      })
      .subscribe({
        next: () => {
          this.bookingService.markPaid(f.email);
          this.router.navigateByUrl('/confirmation');
        },
        error: () => {
          this.paying.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }
}
