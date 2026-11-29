import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { BookingStore, emptyForm } from '../core/booking-store';
import { CheckoutValues } from '../core/models';
import { formatAmount, seatIds, sortSeats, totalPrice } from '../core/seats';
import { ToastService } from '../core/toast';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\d{9}$/;

const fail = (message: string) => ({ message });

const name = (label: string): ValidatorFn => (control) => {
  const value: string = control.value;
  if (value === '') {
    return fail(`${label} is required`);
  }
  return value.length < 2 ? fail(`${label} must be at least 2 characters`) : null;
};

const email: ValidatorFn = (control) => {
  const value: string = control.value;
  if (value === '') {
    return fail('Email is required');
  }
  return EMAIL_PATTERN.test(value) ? null : fail('Enter a valid email address');
};

const confirmEmail: ValidatorFn = (control) => {
  const value: string = control.value;
  if (value === '') {
    return fail('Confirm email is required');
  }
  return value === control.parent?.get('email')?.value ? null : fail('Email addresses do not match');
};

const phone: ValidatorFn = (control) => {
  const value: string = control.value;
  return value === '' || PHONE_PATTERN.test(value) ? null : fail('Phone number must be exactly 9 digits');
};

const terms: ValidatorFn = (control) => (control.value ? null : fail('You must accept the terms and conditions'));

@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  readonly id = input.required<string>();

  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly store = inject(BookingStore);
  private readonly toast = inject(ToastService);

  private readonly initial: CheckoutValues = this.store.booking()?.form ?? emptyForm();

  protected readonly form = new FormGroup({
    firstName: new FormControl(this.initial.firstName, { nonNullable: true, validators: name('First name') }),
    lastName: new FormControl(this.initial.lastName, { nonNullable: true, validators: name('Last name') }),
    email: new FormControl(this.initial.email, { nonNullable: true, validators: email }),
    confirmEmail: new FormControl(this.initial.confirmEmail, { nonNullable: true, validators: confirmEmail }),
    phone: new FormControl(this.initial.phone, { nonNullable: true, validators: phone }),
    terms: new FormControl(this.initial.terms, { nonNullable: true, validators: terms }),
  });

  protected readonly paying = signal(false);

  protected readonly total = computed(() => formatAmount(totalPrice(this.store.booking()?.seats ?? [])));

  constructor() {
    this.form.controls.confirmEmail.updateValueAndValidity({ emitEvent: false });
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.store.setForm(this.form.getRawValue()));
    this.form.controls.email.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.confirmEmail.updateValueAndValidity({ emitEvent: false }));
  }

  protected error(control: AbstractControl): string | null {
    return control.touched ? (control.errors?.['message'] ?? null) : null;
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.id(), 'summary']);
  }

  protected pay(): void {
    if (this.paying()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.show('The form contains errors');
      return;
    }
    const booking = this.store.booking();
    if (!booking) {
      return;
    }
    const seats = sortSeats(booking.seats);
    const { firstName, lastName, email, phone } = this.form.getRawValue();
    this.paying.set(true);
    this.api
      .createReservation({
        screeningId: booking.screeningId,
        seats: seats.flatMap(seatIds),
        customer: { firstName, lastName, email, phone },
        totalPrice: totalPrice(seats),
      })
      .subscribe({
        next: () => {
          this.store.markPaid(email);
          this.router.navigateByUrl('/confirmation');
        },
        error: () => {
          this.paying.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }
}
