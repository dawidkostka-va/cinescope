import { CustomerDetails } from '../booking/booking';

export type DetailsField = keyof CustomerDetails;

/** The message of each field, or `undefined` when the field is valid. */
export type DetailErrors = Record<DetailsField, string | undefined>;

export const DETAILS_FIELDS: readonly DetailsField[] = [
  'firstName',
  'lastName',
  'email',
  'confirmEmail',
  'phone',
  'terms',
];

export const EMPTY_DETAILS: CustomerDetails = {
  firstName: '',
  lastName: '',
  email: '',
  confirmEmail: '',
  phone: '',
  terms: false,
};

/** One or more characters without spaces or `@`, then `@`, then a domain with a dot between two such runs. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PHONE_PATTERN = /^\d{9}$/;

function nameError(value: string, label: string): string | undefined {
  if (value === '') {
    return `${label} is required`;
  }
  if (value.length < 2) {
    return `${label} must be at least 2 characters`;
  }
  return undefined;
}

function emailError(email: string): string | undefined {
  if (email === '') {
    return 'Email is required';
  }
  return EMAIL_PATTERN.test(email) ? undefined : 'Enter a valid email address';
}

function confirmEmailError(confirmEmail: string, email: string): string | undefined {
  if (confirmEmail === '') {
    return 'Confirm email is required';
  }
  return confirmEmail === email ? undefined : 'Email addresses do not match';
}

/** An empty phone number is valid; a filled one must be exactly 9 digits. */
function phoneError(phone: string): string | undefined {
  if (phone === '' || PHONE_PATTERN.test(phone)) {
    return undefined;
  }
  return 'Phone number must be exactly 9 digits';
}

function termsError(terms: boolean): string | undefined {
  return terms ? undefined : 'You must accept the terms and conditions';
}

/** Validates the checkout form values (section 7); values are not trimmed. */
export function detailErrors(details: CustomerDetails): DetailErrors {
  return {
    firstName: nameError(details.firstName, 'First name'),
    lastName: nameError(details.lastName, 'Last name'),
    email: emailError(details.email),
    confirmEmail: confirmEmailError(details.confirmEmail, details.email),
    phone: phoneError(details.phone),
    terms: termsError(details.terms),
  };
}

export function hasErrors(errors: DetailErrors): boolean {
  return DETAILS_FIELDS.some((field) => errors[field] !== undefined);
}
