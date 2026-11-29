import { Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { formatPrice } from '../core/seats';
import { ToastService } from '../core/toast.service';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\d{9}$/;

const emailValidator = (control: AbstractControl): ValidationErrors | null =>
  !control.value || EMAIL_PATTERN.test(control.value) ? null : { email: true };

type TextField = 'firstName' | 'lastName' | 'email' | 'confirmEmail' | 'phone';

const FIELDS: Record<TextField | 'terms', { label: string; message: string }> = {
  firstName: { label: 'First name', message: 'First name must be at least 2 characters' },
  lastName: { label: 'Last name', message: 'Last name must be at least 2 characters' },
  email: { label: 'Email', message: 'Enter a valid email address' },
  confirmEmail: { label: 'Confirm email', message: 'Email addresses do not match' },
  phone: { label: 'Phone number', message: 'Phone number must be exactly 9 digits' },
  terms: { label: 'Terms', message: 'You must accept the terms and conditions' },
};

@Component({
  selector: 'app-checkout',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly booking = inject(BookingService);
  private readonly screeningId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  private readonly initial = this.booking.booking().form;
  private readonly emailControl = new FormControl(this.initial.email, {
    nonNullable: true,
    validators: [Validators.required, emailValidator],
  });
  private readonly confirmEmailControl = new FormControl(this.initial.confirmEmail, {
    nonNullable: true,
    validators: [
      Validators.required,
      (control) => (control.value === this.emailControl.value ? null : { mismatch: true }),
    ],
  });

  protected readonly form = new FormGroup({
    firstName: new FormControl(this.initial.firstName, {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    lastName: new FormControl(this.initial.lastName, {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    email: this.emailControl,
    confirmEmail: this.confirmEmailControl,
    phone: new FormControl(this.initial.phone, {
      nonNullable: true,
      validators: [Validators.pattern(PHONE_PATTERN)],
    }),
    terms: new FormControl(this.initial.terms, {
      nonNullable: true,
      validators: [Validators.requiredTrue],
    }),
  });

  protected readonly paying = signal(false);
  private readonly formVersion = signal(0);

  protected readonly payLabel = computed(() =>
    this.paying() ? 'Processing…' : `Pay ${formatPrice(this.booking.total())} PLN`,
  );

  constructor() {
    this.form.events.subscribe(() => this.formVersion.update((v) => v + 1));
    this.form.valueChanges.subscribe(() => this.booking.setForm(this.form.getRawValue()));
    this.emailControl.valueChanges.subscribe(() =>
      this.confirmEmailControl.updateValueAndValidity(),
    );
  }

  protected error(name: TextField | 'terms'): string | null {
    this.formVersion();
    const control = this.form.controls[name];
    if (!control.touched || !control.errors) {
      return null;
    }
    if (control.errors['required'] && name !== 'terms') {
      return `${FIELDS[name].label} is required`;
    }
    return FIELDS[name].message;
  }

  protected markTermsTouched(): void {
    this.form.controls.terms.markAsTouched();
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.screeningId, 'summary']);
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
    const values = this.form.getRawValue();
    this.paying.set(true);
    this.api
      .createReservation({
        screeningId: Number(this.screeningId),
        seats: this.booking.items().flatMap((item) => item.ids),
        customer: {
          firstName: values.firstName,
          lastName: values.lastName,
          email: values.email,
          phone: values.phone,
        },
        totalPrice: this.booking.total(),
      })
      .subscribe({
        next: () => {
          this.booking.markPaid(values.email);
          this.router.navigateByUrl('/confirmation');
        },
        error: () => {
          this.paying.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }
}
