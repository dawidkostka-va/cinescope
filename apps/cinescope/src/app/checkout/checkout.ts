import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { BookingService, CheckoutValues } from '../core/booking.service';
import { formatPrice } from '../core/seats';
import { ToastService } from '../core/toast.service';

const EMAIL = /^[^\s@]+@[^\s@]*[^\s@]\.[^\s@]+$/;

function textRule(label: string, valid: (v: string) => boolean, message: string): ValidatorFn {
  return (c) => (c.value === '' ? { msg: `${label} is required` } : valid(c.value) ? null : { msg: message });
}

@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class CheckoutComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly booking = inject(BookingService);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly processing = signal(false);
  protected readonly formatPrice = formatPrice;

  private readonly saved = this.booking.state().form;
  protected readonly firstName = new FormControl(this.saved.firstName, {
    nonNullable: true,
    validators: textRule('First name', (v) => v.length >= 2, 'First name must be at least 2 characters'),
  });
  protected readonly lastName = new FormControl(this.saved.lastName, {
    nonNullable: true,
    validators: textRule('Last name', (v) => v.length >= 2, 'Last name must be at least 2 characters'),
  });
  protected readonly email = new FormControl(this.saved.email, {
    nonNullable: true,
    validators: textRule('Email', (v) => EMAIL.test(v), 'Enter a valid email address'),
  });
  protected readonly confirmEmail = new FormControl(this.saved.confirmEmail, {
    nonNullable: true,
    validators: textRule('Confirm email', (v) => v === this.email.value, 'Email addresses do not match'),
  });
  protected readonly phone = new FormControl(this.saved.phone, {
    nonNullable: true,
    validators: (c: AbstractControl) =>
      c.value === '' || /^\d{9}$/.test(c.value) ? null : { msg: 'Phone number must be exactly 9 digits' },
  });
  protected readonly terms = new FormControl(this.saved.terms, {
    nonNullable: true,
    validators: (c: AbstractControl) => (c.value ? null : { msg: 'You must accept the terms and conditions' }),
  });

  protected readonly form = new FormGroup({
    firstName: this.firstName,
    lastName: this.lastName,
    email: this.email,
    confirmEmail: this.confirmEmail,
    phone: this.phone,
    terms: this.terms,
  });

  constructor() {
    this.email.valueChanges.subscribe(() => this.confirmEmail.updateValueAndValidity());
    this.form.valueChanges.subscribe(() => this.booking.setForm(this.form.getRawValue() as CheckoutValues));
  }

  protected error(control: AbstractControl): string | null {
    return control.touched && control.invalid ? (control.errors?.['msg'] ?? null) : null;
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.id, 'summary']);
  }

  protected pay(): void {
    if (this.processing()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.show('The form contains errors');
      return;
    }
    const v = this.form.getRawValue();
    this.processing.set(true);
    this.api
      .reserve({
        screeningId: Number(this.id),
        seats: this.booking.items().flatMap((item) => item.ids),
        customer: { firstName: v.firstName, lastName: v.lastName, email: v.email, phone: v.phone },
        totalPrice: this.booking.total(),
      })
      .subscribe({
        next: () => {
          this.booking.markPaid(v.email);
          this.router.navigateByUrl('/confirmation');
        },
        error: () => {
          this.processing.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }
}
