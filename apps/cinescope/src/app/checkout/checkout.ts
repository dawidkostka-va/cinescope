import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
import { CheckoutForm } from '../core/models';
import { formatPrice } from '../core/seats';
import { ToastService } from '../core/toast.service';

type FieldKey = 'firstName' | 'lastName' | 'email' | 'confirmEmail' | 'phone';

interface Field {
  key: FieldKey;
  id: string;
  label: string;
  requiredMessage: string | null;
  ruleMessage: string;
}

const FIELDS: Field[] = [
  {
    key: 'firstName',
    id: 'first-name',
    label: 'First name *',
    requiredMessage: 'First name is required',
    ruleMessage: 'First name must be at least 2 characters',
  },
  {
    key: 'lastName',
    id: 'last-name',
    label: 'Last name *',
    requiredMessage: 'Last name is required',
    ruleMessage: 'Last name must be at least 2 characters',
  },
  {
    key: 'email',
    id: 'email',
    label: 'Email *',
    requiredMessage: 'Email is required',
    ruleMessage: 'Enter a valid email address',
  },
  {
    key: 'confirmEmail',
    id: 'confirm-email',
    label: 'Confirm email *',
    requiredMessage: 'Confirm email is required',
    ruleMessage: 'Email addresses do not match',
  },
  {
    key: 'phone',
    id: 'phone',
    label: 'Phone number',
    requiredMessage: null,
    ruleMessage: 'Phone number must be exactly 9 digits',
  },
];

const TERMS_MESSAGE = 'You must accept the terms and conditions';

const emailValidator = (control: AbstractControl): ValidationErrors | null =>
  control.value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(control.value) ? null : { email: true };

const confirmEmailValidator = (control: AbstractControl): ValidationErrors | null =>
  control.value === control.parent?.get('email')?.value ? null : { mismatch: true };

const phoneValidator = (control: AbstractControl): ValidationErrors | null =>
  control.value === '' || /^[0-9]{9}$/.test(control.value) ? null : { phone: true };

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
  private readonly bookingService = inject(BookingService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly fields = FIELDS;
  protected readonly processing = signal(false);
  protected readonly total = computed(() => formatPrice(this.bookingService.totalPrice()));

  private readonly initial = this.bookingService.booking()?.form;

  protected readonly form = new FormGroup({
    firstName: new FormControl(this.initial?.firstName ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    lastName: new FormControl(this.initial?.lastName ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    email: new FormControl(this.initial?.email ?? '', {
      nonNullable: true,
      validators: [Validators.required, emailValidator],
    }),
    confirmEmail: new FormControl(this.initial?.confirmEmail ?? '', {
      nonNullable: true,
      validators: [Validators.required, confirmEmailValidator],
    }),
    phone: new FormControl(this.initial?.phone ?? '', {
      nonNullable: true,
      validators: [phoneValidator],
    }),
    terms: new FormControl(this.initial?.terms ?? false, {
      nonNullable: true,
      validators: [Validators.requiredTrue],
    }),
  });

  private readonly version = signal(0);

  protected readonly messages = computed(() => {
    this.version();
    const result: Record<string, string | null> = {};
    for (const field of FIELDS) {
      const control = this.form.controls[field.key];
      if (!control.touched || !control.errors) result[field.key] = null;
      else
        result[field.key] =
          control.errors['required'] && field.requiredMessage
            ? field.requiredMessage
            : field.ruleMessage;
    }
    const terms = this.form.controls.terms;
    result['terms'] = terms.touched && terms.errors ? TERMS_MESSAGE : null;
    return result;
  });

  constructor() {
    this.form.events.pipe(takeUntilDestroyed()).subscribe(() => this.version.update((v) => v + 1));
    this.form.controls.email.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.confirmEmail.updateValueAndValidity());
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.bookingService.updateForm(this.form.getRawValue() as CheckoutForm));
  }

  protected markTermsTouched(): void {
    this.form.controls.terms.markAsTouched();
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.route.snapshot.paramMap.get('id'), 'summary']);
  }

  protected pay(): void {
    if (this.processing()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.show('The form contains errors');
      return;
    }
    const booking = this.bookingService.booking();
    if (!booking) return;
    const { firstName, lastName, email, phone } = this.form.getRawValue();
    this.processing.set(true);
    this.api
      .createReservation({
        screeningId: booking.screeningId,
        seats: this.bookingService.items().flatMap((item) => item.ids),
        customer: { firstName, lastName, email, phone },
        totalPrice: this.bookingService.totalPrice(),
      })
      .subscribe({
        next: () => {
          this.bookingService.markPaid(email);
          this.router.navigateByUrl('/confirmation');
        },
        error: () => {
          this.processing.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }
}
