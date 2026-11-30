import { FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { CheckoutValues } from '../booking';

/** A valid email: characters without spaces or `@`, `@`, then a domain with a dot between non-empty parts (section 7). */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A phone number, when filled: exactly 9 digits (section 7). */
export const PHONE_PATTERN = /^\d{9}$/;

export const EMPTY_CHECKOUT: CheckoutValues = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

export type TextField = Exclude<keyof CheckoutValues, 'terms'>;
export type CheckoutField = keyof CheckoutValues;

/** Labels without the required-field asterisk, as used in the `<Label> is required` messages. */
const LABELS: Record<TextField, string> = {
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  confirmEmail: 'Confirm email',
  phone: 'Phone number',
};

const TERMS_MESSAGE = 'You must accept the terms and conditions';

/**
 * Builds the checkout form (section 7). Confirm email compares with Email as typed. The caller
 * re-validates Confirm email when Email changes.
 */
export function createCheckoutForm(values: CheckoutValues) {
  const email = new FormControl(values.email, {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(EMAIL_PATTERN)],
  });
  const confirmEmail = new FormControl(values.confirmEmail, {
    nonNullable: true,
    validators: [
      Validators.required,
      (control) => (control.value === email.value ? null : { mismatch: true }),
    ],
  });
  return new FormGroup({
    firstName: new FormControl(values.firstName, {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    lastName: new FormControl(values.lastName, {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    email,
    confirmEmail,
    phone: new FormControl(values.phone, { nonNullable: true, validators: [Validators.pattern(PHONE_PATTERN)] }),
    terms: new FormControl(values.terms, { nonNullable: true, validators: [Validators.requiredTrue] }),
  });
}

/**
 * The message for a failing field, or null when the field is valid. At most one message per field;
 * an empty required field asks for the field, any other failure states the rule.
 */
export function errorMessage(field: CheckoutField, errors: ValidationErrors | null): string | null {
  if (!errors) {
    return null;
  }
  if (field === 'terms') {
    return TERMS_MESSAGE;
  }
  if (errors['required']) {
    return `${LABELS[field]} is required`;
  }
  switch (field) {
    case 'firstName':
    case 'lastName':
      return `${LABELS[field]} must be at least 2 characters`;
    case 'email':
      return 'Enter a valid email address';
    case 'confirmEmail':
      return 'Email addresses do not match';
    case 'phone':
      return 'Phone number must be exactly 9 digits';
    default:
      return null;
  }
}
