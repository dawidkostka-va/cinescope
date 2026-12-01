import { CheckoutValues } from './booking-store';

export type CheckoutField = 'firstName' | 'lastName' | 'email' | 'confirmEmail' | 'phone' | 'termsAccepted';

/** The message of each field, or undefined when the field is valid (section 7). */
export type CheckoutErrors = Record<CheckoutField, string | undefined>;

/** `local@domain.tld`: no spaces or `@`, with a dot having at least one character on each side. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\d{9}$/;

function nameError(value: string, label: string): string | undefined {
  if (value === '') {
    return `${label} is required`;
  }
  return value.length < 2 ? `${label} must be at least 2 characters` : undefined;
}

function emailError(email: string): string | undefined {
  if (email === '') {
    return 'Email is required';
  }
  return EMAIL_PATTERN.test(email) ? undefined : 'Enter a valid email address';
}

function confirmEmailError({ email, confirmEmail }: CheckoutValues): string | undefined {
  if (confirmEmail === '') {
    return 'Confirm email is required';
  }
  return confirmEmail === email ? undefined : 'Email addresses do not match';
}

/** Validates the checkout values as typed, without trimming. An empty phone number is valid. */
export function validateCheckout(values: CheckoutValues): CheckoutErrors {
  return {
    firstName: nameError(values.firstName, 'First name'),
    lastName: nameError(values.lastName, 'Last name'),
    email: emailError(values.email),
    confirmEmail: confirmEmailError(values),
    phone: values.phone === '' || PHONE_PATTERN.test(values.phone) ? undefined : 'Phone number must be exactly 9 digits',
    termsAccepted: values.termsAccepted ? undefined : 'You must accept the terms and conditions',
  };
}

/** Whether any field of a validation result has a message. */
export function hasErrors(errors: CheckoutErrors): boolean {
  return Object.values(errors).some((message) => message !== undefined);
}
