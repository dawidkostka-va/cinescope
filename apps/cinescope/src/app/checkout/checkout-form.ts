/** The six values of the checkout form, as typed. */
export interface CheckoutForm {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

export type TextField = 'firstName' | 'lastName' | 'email' | 'confirmEmail' | 'phone';
export type CheckoutField = keyof CheckoutForm;

export const CHECKOUT_FIELDS: readonly CheckoutField[] = [
  'firstName',
  'lastName',
  'email',
  'confirmEmail',
  'phone',
  'terms',
];

export const EMPTY_CHECKOUT_FORM: CheckoutForm = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

/** Message of each field whose rule fails; a field that passes has no message. */
export type CheckoutErrors = Partial<Record<CheckoutField, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9]{9}$/;

function nameError(value: string, label: string): string | undefined {
  if (value === '') {
    return `${label} is required`;
  }
  if (value.length < 2) {
    return `${label} must be at least 2 characters`;
  }
  return undefined;
}

/** Validates the values as typed, without trimming; an empty phone number is valid. */
export function validateCheckoutForm(form: CheckoutForm): CheckoutErrors {
  return {
    firstName: nameError(form.firstName, 'First name'),
    lastName: nameError(form.lastName, 'Last name'),
    email: emailError(form.email),
    confirmEmail: confirmEmailError(form),
    phone:
      form.phone === '' || PHONE_PATTERN.test(form.phone)
        ? undefined
        : 'Phone number must be exactly 9 digits',
    terms: form.terms ? undefined : 'You must accept the terms and conditions',
  };
}

function emailError(email: string): string | undefined {
  if (email === '') {
    return 'Email is required';
  }
  return EMAIL_PATTERN.test(email) ? undefined : 'Enter a valid email address';
}

function confirmEmailError(form: CheckoutForm): string | undefined {
  if (form.confirmEmail === '') {
    return 'Confirm email is required';
  }
  return form.confirmEmail === form.email ? undefined : 'Email addresses do not match';
}

export function hasErrors(errors: CheckoutErrors): boolean {
  return CHECKOUT_FIELDS.some((field) => errors[field] !== undefined);
}
