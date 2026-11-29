import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { BookingService, emptyForm } from '../core/booking.service';
import { ApiService } from '../core/api.service';
import { CustomerForm } from '../core/models';
import { formatPrice } from '../core/seats';
import { ToastService } from '../core/toast.service';

type TextField = 'firstName' | 'lastName' | 'email' | 'confirmEmail' | 'phone';
type Field = TextField | 'terms';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FIELDS: Field[] = ['firstName', 'lastName', 'email', 'confirmEmail', 'phone', 'terms'];

function validate(form: CustomerForm): Record<Field, string | null> {
  const required = (value: string, label: string) => (value === '' ? `${label} is required` : null);
  return {
    firstName:
      required(form.firstName, 'First name') ??
      (form.firstName.length < 2 ? 'First name must be at least 2 characters' : null),
    lastName:
      required(form.lastName, 'Last name') ??
      (form.lastName.length < 2 ? 'Last name must be at least 2 characters' : null),
    email:
      required(form.email, 'Email') ??
      (EMAIL.test(form.email) ? null : 'Enter a valid email address'),
    confirmEmail:
      required(form.confirmEmail, 'Confirm email') ??
      (form.confirmEmail === form.email ? null : 'Email addresses do not match'),
    phone:
      form.phone === '' || /^[0-9]{9}$/.test(form.phone)
        ? null
        : 'Phone number must be exactly 9 digits',
    terms: form.terms ? null : 'You must accept the terms and conditions',
  };
}

@Component({
  selector: 'app-checkout',
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class CheckoutComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly booking = inject(BookingService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly screeningId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly form = computed(() => this.booking.booking()?.form ?? emptyForm());
  private readonly touched = signal<Record<Field, boolean>>({
    firstName: false,
    lastName: false,
    email: false,
    confirmEmail: false,
    phone: false,
    terms: false,
  });
  private readonly errors = computed(() => validate(this.form()));
  protected readonly submitting = signal(false);
  protected readonly payLabel = computed(() =>
    this.submitting() ? 'Processing…' : `Pay ${formatPrice(this.booking.total())}`,
  );

  protected error(field: Field): string | null {
    return this.touched()[field] ? this.errors()[field] : null;
  }

  protected setText(field: TextField, value: string): void {
    this.booking.setForm({ ...this.form(), [field]: value });
  }

  protected touch(field: Field): void {
    this.touched.update((t) => ({ ...t, [field]: true }));
  }

  protected setTerms(checked: boolean): void {
    this.booking.setForm({ ...this.form(), terms: checked });
    this.touch('terms');
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.screeningId, 'summary']);
  }

  protected pay(): void {
    if (this.submitting()) return;
    const errors = this.errors();
    if (FIELDS.some((f) => errors[f])) {
      this.touched.set({
        firstName: true,
        lastName: true,
        email: true,
        confirmEmail: true,
        phone: true,
        terms: true,
      });
      this.toast.show('The form contains errors');
      return;
    }
    const form = this.form();
    const booking = this.booking.booking();
    if (!booking) return;
    this.submitting.set(true);
    this.api
      .reserve({
        screeningId: booking.screeningId,
        seats: this.booking.items().flatMap((item) => item.ids),
        customer: {
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          phone: form.phone,
        },
        totalPrice: this.booking.total(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.booking.markPaid(form.email);
          this.router.navigateByUrl('/confirmation');
        },
        error: () => {
          this.submitting.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }
}
