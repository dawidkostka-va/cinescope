import { Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { ApiService } from '../api.service';
import { BookingService, emptyForm } from '../booking.service';
import { formatAmount, toItems, totalOf } from '../seating';
import { ToastService } from '../toast.service';

const failure = (msg: string): ValidationErrors => ({ msg });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function name(label: string) {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value as string;
    if (value === '') {
      return failure(`${label} is required`);
    }
    return value.length < 2 ? failure(`${label} must be at least 2 characters`) : null;
  };
}

@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly bookingService = inject(BookingService);
  private readonly toast = inject(ToastService);

  private readonly items = computed(() => toItems(this.bookingService.booking()?.seats ?? []));
  protected readonly total = computed(() => formatAmount(totalOf(this.items())));
  protected readonly paying = signal(false);
  protected readonly termsLeft = signal(false);

  private readonly screeningId = this.bookingService.booking()?.screeningId ?? 0;
  private readonly initial = this.bookingService.booking()?.form ?? emptyForm();
  private readonly email = new FormControl(this.initial.email, {
    nonNullable: true,
    validators: (c) => {
      const value = c.value as string;
      if (value === '') {
        return failure('Email is required');
      }
      return EMAIL.test(value) ? null : failure('Enter a valid email address');
    },
  });

  protected readonly form = new FormGroup({
    firstName: new FormControl(this.initial.firstName, { nonNullable: true, validators: name('First name') }),
    lastName: new FormControl(this.initial.lastName, { nonNullable: true, validators: name('Last name') }),
    email: this.email,
    confirmEmail: new FormControl(this.initial.confirmEmail, {
      nonNullable: true,
      validators: (c) => {
        const value = c.value as string;
        if (value === '') {
          return failure('Confirm email is required');
        }
        return value === this.email.value ? null : failure('Email addresses do not match');
      },
    }),
    phone: new FormControl(this.initial.phone, {
      nonNullable: true,
      validators: (c) => {
        const value = c.value as string;
        return value === '' || /^\d{9}$/.test(value) ? null : failure('Phone number must be exactly 9 digits');
      },
    }),
    terms: new FormControl(this.initial.terms, {
      nonNullable: true,
      validators: (c) => (c.value ? null : failure('You must accept the terms and conditions')),
    }),
  });

  constructor() {
    this.email.valueChanges.subscribe(() => this.form.controls.confirmEmail.updateValueAndValidity({ emitEvent: false }));
    this.form.valueChanges.subscribe(() => this.bookingService.setForm(this.form.getRawValue()));
  }

  protected message(control: AbstractControl): string {
    return control.errors?.['msg'] ?? '';
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.screeningId, 'summary']);
  }

  protected pay(): void {
    this.form.markAllAsTouched();
    this.termsLeft.set(true);
    if (this.form.invalid) {
      this.toast.show('The form contains errors');
      return;
    }
    const { firstName, lastName, email, phone } = this.form.getRawValue();
    this.paying.set(true);
    this.api
      .createReservation({
        screeningId: this.screeningId,
        seats: this.items().flatMap((item) => item.ids),
        customer: { firstName, lastName, email, phone },
        totalPrice: totalOf(this.items()),
      })
      .subscribe({
        next: () => {
          this.bookingService.markPaid(email);
          this.router.navigate(['/confirmation']);
        },
        error: () => {
          this.paying.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }
}
