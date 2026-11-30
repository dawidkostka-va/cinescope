/** Values of the checkout form as typed (section 7). `terms` is the checkbox. */
export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

export type CheckoutField = keyof CheckoutValues;

/** The text fields, as opposed to the terms checkbox. */
export type CheckoutTextField = Exclude<CheckoutField, 'terms'>;

/** Message per field; a field without a broken rule has no entry. */
export type CheckoutErrors = Partial<Record<CheckoutField, string>>;

export const EMPTY_CHECKOUT_VALUES: CheckoutValues = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

/** Local part, `@`, then a domain with a dot that has at least one character on each side. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PHONE_PATTERN = /^\d{9}$/;

function nameError(label: string, value: string): string | undefined {
  if (value === '') {
    return `${label} is required`;
  }
  if (value.length < 2) {
    return `${label} must be at least 2 characters`;
  }
  return undefined;
}

function emailError(values: CheckoutValues): string | undefined {
  if (values.email === '') {
    return 'Email is required';
  }
  return EMAIL_PATTERN.test(values.email) ? undefined : 'Enter a valid email address';
}

function confirmEmailError(values: CheckoutValues): string | undefined {
  if (values.confirmEmail === '') {
    return 'Confirm email is required';
  }
  return values.confirmEmail === values.email ? undefined : 'Email addresses do not match';
}

function phoneError(phone: string): string | undefined {
  return phone === '' || PHONE_PATTERN.test(phone) ? undefined : 'Phone number must be exactly 9 digits';
}

/** Checks every field; each broken field gets its one message (section 7). */
export function validateCheckout(values: CheckoutValues): CheckoutErrors {
  const messages: Record<CheckoutField, string | undefined> = {
    firstName: nameError('First name', values.firstName),
    lastName: nameError('Last name', values.lastName),
    email: emailError(values),
    confirmEmail: confirmEmailError(values),
    phone: phoneError(values.phone),
    terms: values.terms ? undefined : 'You must accept the terms and conditions',
  };
  const errors: CheckoutErrors = {};
  for (const field of Object.keys(messages) as CheckoutField[]) {
    const message = messages[field];
    if (message !== undefined) {
      errors[field] = message;
    }
  }
  return errors;
}
