import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { BookingService, emptyForm } from '../core/booking.service';
import { CheckoutValues } from '../core/models';
import { formatPrice } from '../core/seats';
import { ToastService } from '../core/toast.service';

type TextField = Exclude<keyof CheckoutValues, 'terms'>;

interface FieldConfig {
  name: TextField;
  label: string;
  testId: string;
  autocomplete: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function textRule(label: string, valid: (value: string) => boolean, message: string): ValidatorFn {
  return (control) => {
    const value = control.value as string;
    if (value === '') {
      return { message: `${label} is required` };
    }
    return valid(value) ? null : { message };
  };
}

const confirmEmailRule: ValidatorFn = (control: AbstractControl) => {
  const value = control.value as string;
  if (value === '') {
    return { message: 'Confirm email is required' };
  }
  return value === control.parent?.get('email')?.value
    ? null
    : { message: 'Email addresses do not match' };
};

const phoneRule: ValidatorFn = (control) =>
  control.value === '' || /^\d{9}$/.test(control.value as string)
    ? null
    : { message: 'Phone number must be exactly 9 digits' };

const termsRule: ValidatorFn = (control) =>
  control.value === true ? null : { message: 'You must accept the terms and conditions' };

@Component({
  selector: 'app-checkout',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly booking = inject(BookingService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly fields: FieldConfig[] = [
    { name: 'firstName', label: 'First name', testId: 'first-name', autocomplete: 'given-name' },
    { name: 'lastName', label: 'Last name', testId: 'last-name', autocomplete: 'family-name' },
    { name: 'email', label: 'Email', testId: 'email', autocomplete: 'email' },
    { name: 'confirmEmail', label: 'Confirm email', testId: 'confirm-email', autocomplete: 'off' },
    { name: 'phone', label: 'Phone number', testId: 'phone', autocomplete: 'tel' },
  ];
  private readonly required = new Set<TextField>([
    'firstName',
    'lastName',
    'email',
    'confirmEmail',
  ]);

  protected readonly form = this.createForm();
  protected readonly processing = signal(false);
  protected readonly payLabel = computed(() =>
    this.processing() ? 'Processing…' : `Pay ${formatPrice(this.booking.total())}`,
  );

  constructor() {
    this.form.controls.confirmEmail.updateValueAndValidity({ emitEvent: false });
    this.form.controls.email.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.confirmEmail.updateValueAndValidity());
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.booking.setForm(this.form.getRawValue()));
  }

  protected isRequired(name: TextField): boolean {
    return this.required.has(name);
  }

  protected error(name: keyof CheckoutValues): string | null {
    const control = this.form.controls[name];
    return control.touched && control.errors ? (control.errors['message'] as string) : null;
  }

  protected pay(): void {
    if (this.processing()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.show('The form contains errors');
      return;
    }
    const { firstName, lastName, email, phone } = this.form.getRawValue();
    this.processing.set(true);
    this.api
      .createReservation({
        screeningId: this.booking.booking()?.screeningId ?? 0,
        seats: this.booking.tickets().flatMap((ticket) => ticket.ids),
        customer: { firstName, lastName, email, phone },
        totalPrice: this.booking.total(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.booking.markPaid(email);
          this.router.navigateByUrl('/confirmation');
        },
        error: () => {
          this.processing.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.route.snapshot.paramMap.get('id'), 'summary']);
  }

  private createForm() {
    const values = this.booking.booking()?.form ?? emptyForm();
    return new FormGroup({
      firstName: new FormControl(values.firstName, {
        nonNullable: true,
        validators: textRule(
          'First name',
          (v) => v.length >= 2,
          'First name must be at least 2 characters',
        ),
      }),
      lastName: new FormControl(values.lastName, {
        nonNullable: true,
        validators: textRule(
          'Last name',
          (v) => v.length >= 2,
          'Last name must be at least 2 characters',
        ),
      }),
      email: new FormControl(values.email, {
        nonNullable: true,
        validators: textRule('Email', (v) => EMAIL_PATTERN.test(v), 'Enter a valid email address'),
      }),
      confirmEmail: new FormControl(values.confirmEmail, {
        nonNullable: true,
        validators: confirmEmailRule,
      }),
      phone: new FormControl(values.phone, { nonNullable: true, validators: phoneRule }),
      terms: new FormControl(values.terms, { nonNullable: true, validators: termsRule }),
    });
  }
}
