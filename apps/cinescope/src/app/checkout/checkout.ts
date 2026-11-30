import { Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../api.service';
import { BookingService, emptyForm } from '../booking.service';
import { CheckoutForm } from '../models';
import { formatPrice } from '../seating';
import { ToastService } from '../toast/toast';

type TextField = 'firstName' | 'lastName' | 'email' | 'confirmEmail' | 'phone';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LABELS: Record<TextField, string> = {
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  confirmEmail: 'Confirm email',
  phone: 'Phone number',
};

function messageFor(field: TextField, value: string, email: string): string | null {
  if (field === 'phone') {
    return value === '' || /^[0-9]{9}$/.test(value) ? null : 'Phone number must be exactly 9 digits';
  }
  if (value === '') {
    return `${LABELS[field]} is required`;
  }
  switch (field) {
    case 'firstName':
    case 'lastName':
      return value.length >= 2 ? null : `${LABELS[field]} must be at least 2 characters`;
    case 'email':
      return EMAIL_PATTERN.test(value) ? null : 'Enter a valid email address';
    case 'confirmEmail':
      return value === email ? null : 'Email addresses do not match';
  }
}

function fieldValidator(field: TextField) {
  return (control: AbstractControl): ValidationErrors | null => {
    const email = field === 'confirmEmail' ? ((control.parent?.get('email')?.value as string) ?? '') : '';
    const message = messageFor(field, (control.value as string) ?? '', email);
    return message ? { message } : null;
  };
}

function termsValidator(control: AbstractControl): ValidationErrors | null {
  return control.value === true ? null : { message: 'You must accept the terms and conditions' };
}

@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly router = inject(Router);
  private readonly booking = inject(BookingService);
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly screeningId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  private readonly saved: CheckoutForm = this.booking.booking()?.form ?? emptyForm();

  protected readonly form = new FormGroup({
    firstName: new FormControl(this.saved.firstName, { nonNullable: true, validators: fieldValidator('firstName') }),
    lastName: new FormControl(this.saved.lastName, { nonNullable: true, validators: fieldValidator('lastName') }),
    email: new FormControl(this.saved.email, { nonNullable: true, validators: fieldValidator('email') }),
    confirmEmail: new FormControl(this.saved.confirmEmail, {
      nonNullable: true,
      validators: fieldValidator('confirmEmail'),
    }),
    phone: new FormControl(this.saved.phone, { nonNullable: true, validators: fieldValidator('phone') }),
    terms: new FormControl(this.saved.terms, { nonNullable: true, validators: termsValidator }),
  });

  private readonly revision = signal(0);
  protected readonly termsTouched = signal(false);
  protected readonly submitting = signal(false);
  protected readonly payLabel = computed(() =>
    this.submitting() ? 'Processing…' : `Pay ${formatPrice(this.booking.total())}`,
  );

  constructor() {
    this.form.controls.email.valueChanges.subscribe(() => this.form.controls.confirmEmail.updateValueAndValidity());
    this.form.valueChanges.subscribe(() => {
      this.booking.updateForm(this.form.getRawValue());
      this.revision.update((n) => n + 1);
    });
  }

  protected error(field: TextField | 'terms'): string | null {
    this.revision();
    const control = this.form.controls[field];
    const touched = field === 'terms' ? this.termsTouched() : control.touched;
    return touched && control.invalid ? ((control.errors?.['message'] as string) ?? null) : null;
  }

  protected blurred(): void {
    this.revision.update((n) => n + 1);
  }

  protected toggleTerms(checked: boolean): void {
    this.form.controls.terms.setValue(checked);
    this.termsTouched.set(true);
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.screeningId, 'summary']);
  }

  protected pay(): void {
    if (this.submitting()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.termsTouched.set(true);
      this.revision.update((n) => n + 1);
      this.toast.show('The form contains errors');
      return;
    }
    const value = this.form.getRawValue();
    this.submitting.set(true);
    this.api
      .createReservation({
        screeningId: this.screeningId,
        seats: this.booking.items().flatMap((item) => item.ids),
        customer: { firstName: value.firstName, lastName: value.lastName, email: value.email, phone: value.phone },
        totalPrice: this.booking.total(),
      })
      .subscribe({
        next: () => {
          this.booking.markPaid(value.email);
          this.router.navigateByUrl('/confirmation');
        },
        error: () => {
          this.submitting.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }
}
