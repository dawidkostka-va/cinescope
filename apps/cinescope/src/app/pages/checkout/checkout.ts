import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { BookingService } from '../../core/booking.service';
import { CheckoutValues } from '../../core/models';
import { formatPrice, seatIds, totalPrice } from '../../core/seating';
import { ToastService } from '../../core/toast.service';

type TextField = 'firstName' | 'lastName' | 'email' | 'confirmEmail' | 'phone';
type Field = TextField | 'terms';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TEXT_FIELDS: { name: TextField; id: string; label: string; required: boolean }[] = [
  { name: 'firstName', id: 'first-name', label: 'First name', required: true },
  { name: 'lastName', id: 'last-name', label: 'Last name', required: true },
  { name: 'email', id: 'email', label: 'Email', required: true },
  { name: 'confirmEmail', id: 'confirm-email', label: 'Confirm email', required: true },
  { name: 'phone', id: 'phone', label: 'Phone number', required: false },
];

const FIELD_NAMES: Field[] = [...TEXT_FIELDS.map((f) => f.name), 'terms'];

function message(field: Field, value: string | boolean, otherEmail: string): string | null {
  const text = typeof value === 'string' ? value : '';
  switch (field) {
    case 'firstName':
      return text === '' ? 'First name is required' : text.length < 2 ? 'First name must be at least 2 characters' : null;
    case 'lastName':
      return text === '' ? 'Last name is required' : text.length < 2 ? 'Last name must be at least 2 characters' : null;
    case 'email':
      return text === '' ? 'Email is required' : EMAIL_PATTERN.test(text) ? null : 'Enter a valid email address';
    case 'confirmEmail':
      return text === '' ? 'Confirm email is required' : text === otherEmail ? null : 'Email addresses do not match';
    case 'phone':
      return text === '' || /^\d{9}$/.test(text) ? null : 'Phone number must be exactly 9 digits';
    case 'terms':
      return value ? null : 'You must accept the terms and conditions';
  }
}

const validatorFor =
  (field: Field): ValidatorFn =>
  (control: AbstractControl) => {
    const otherEmail = field === 'confirmEmail' ? String(control.parent?.get('email')?.value ?? '') : '';
    const error = message(field, control.value, otherEmail);
    return error ? { message: error } : null;
  };

@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  private readonly api = inject(ApiService);
  private readonly bookingService = inject(BookingService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly screeningId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly textFields = TEXT_FIELDS;

  protected readonly form = this.createForm();
  private readonly formVersion = signal(0);

  protected readonly errors = computed(() => {
    this.formVersion();
    const result = {} as Record<Field, string | null>;
    for (const name of FIELD_NAMES) {
      const control = this.form.controls[name];
      result[name] = control.touched ? ((control.errors?.['message'] as string | undefined) ?? null) : null;
    }
    return result;
  });

  protected readonly processing = signal(false);
  protected readonly total = computed(() => formatPrice(totalPrice(this.bookingService.booking()?.items ?? [])));

  constructor() {
    this.form.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.formVersion.update((v) => v + 1));
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.bookingService.setForm(this.form.getRawValue()));
    this.form.controls.email.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.form.controls.confirmEmail.updateValueAndValidity());
  }

  private createForm() {
    const saved = this.bookingService.booking()?.form;
    const control = <T extends string | boolean>(field: Field, value: T | undefined, fallback: T) =>
      new FormControl<T>(value ?? fallback, { nonNullable: true, validators: [validatorFor(field)] });
    const form = new FormGroup({
      firstName: control('firstName', saved?.firstName, ''),
      lastName: control('lastName', saved?.lastName, ''),
      email: control('email', saved?.email, ''),
      confirmEmail: control('confirmEmail', saved?.confirmEmail, ''),
      phone: control('phone', saved?.phone, ''),
      terms: control('terms', saved?.terms, false),
    });
    form.controls.confirmEmail.updateValueAndValidity();
    return form;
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
    const values: CheckoutValues = this.form.getRawValue();
    const items = this.bookingService.booking()?.items ?? [];
    this.processing.set(true);
    this.api
      .createReservation({
        screeningId: this.screeningId,
        seats: items.flatMap(seatIds),
        customer: {
          firstName: values.firstName,
          lastName: values.lastName,
          email: values.email,
          phone: values.phone,
        },
        totalPrice: totalPrice(items),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.bookingService.markPaid(values.email);
          this.router.navigateByUrl('/confirmation');
        },
        error: () => {
          this.processing.set(false);
          this.toast.show('Payment failed. Please try again.');
        },
      });
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.screeningId, 'summary']);
  }
}
