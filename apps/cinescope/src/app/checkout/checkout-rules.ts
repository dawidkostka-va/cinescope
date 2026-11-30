// Validation of the checkout form (spec section 7).

import { CheckoutValues } from '../core/booking';

export type CheckoutField = keyof CheckoutValues;

export const CHECKOUT_FIELDS: readonly CheckoutField[] = [
  'firstName',
  'lastName',
  'email',
  'confirmEmail',
  'phone',
  'terms',
];

export const EMPTY_CHECKOUT: CheckoutValues = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

/** One or more characters without spaces or `@`, `@`, a domain with a dot between characters. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\d{9}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value);
}

function nameError(value: string, label: string): string | undefined {
  if (value === '') {
    return `${label} is required`;
  }
  if (value.length < 2) {
    return `${label} must be at least 2 characters`;
  }
  return undefined;
}

/**
 * The message of every field that breaks its rule, at most one per field. Fields that pass
 * have no entry. Values are used as typed, without trimming.
 */
export function checkoutErrors(values: CheckoutValues): Partial<Record<CheckoutField, string>> {
  const errors: Partial<Record<CheckoutField, string>> = {};
  const set = (field: CheckoutField, message: string | undefined): void => {
    if (message !== undefined) {
      errors[field] = message;
    }
  };

  set('firstName', nameError(values.firstName, 'First name'));
  set('lastName', nameError(values.lastName, 'Last name'));

  if (values.email === '') {
    set('email', 'Email is required');
  } else if (!isValidEmail(values.email)) {
    set('email', 'Enter a valid email address');
  }

  if (values.confirmEmail === '') {
    set('confirmEmail', 'Confirm email is required');
  } else if (values.confirmEmail !== values.email) {
    set('confirmEmail', 'Email addresses do not match');
  }

  if (values.phone !== '' && !PHONE_PATTERN.test(values.phone)) {
    set('phone', 'Phone number must be exactly 9 digits');
  }

  if (!values.terms) {
    set('terms', 'You must accept the terms and conditions');
  }

  return errors;
}
