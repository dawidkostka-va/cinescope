import { CheckoutValues } from '../booking/booking';
import { createCheckoutForm, messageOf } from './checkout-form';

const EMPTY: CheckoutValues = { firstName: '', lastName: '', email: '', confirmEmail: '', phone: '', terms: false };

function valid(overrides: Partial<CheckoutValues> = {}): CheckoutValues {
  return {
    firstName: 'Anna',
    lastName: 'Kowalska',
    email: 'anna.kowalska@example.com',
    confirmEmail: 'anna.kowalska@example.com',
    phone: '123456789',
    terms: true,
    ...overrides,
  };
}

describe('checkout form', () => {
  it('reports the required messages of empty fields', () => {
    const form = createCheckoutForm(EMPTY);
    expect(messageOf(form.controls.firstName)).toBe('First name is required');
    expect(messageOf(form.controls.lastName)).toBe('Last name is required');
    expect(messageOf(form.controls.email)).toBe('Email is required');
    expect(messageOf(form.controls.confirmEmail)).toBe('Confirm email is required');
    expect(form.controls.terms.invalid).toBe(true);
    expect(form.invalid).toBe(true);
  });

  it('requires names of at least two characters', () => {
    const form = createCheckoutForm(valid({ firstName: 'A', lastName: 'Ko' }));
    expect(messageOf(form.controls.firstName)).toBe('First name must be at least 2 characters');
    expect(messageOf(form.controls.lastName)).toBe('');
  });

  it('accepts only valid email addresses', () => {
    const emailOf = (email: string) => messageOf(createCheckoutForm(valid({ email })).controls.email);
    expect(emailOf('anna@example.com')).toBe('');
    for (const bad of ['not-an-email', 'a@b', 'a@.com', 'a b@example.com']) {
      expect(emailOf(bad)).toBe('Enter a valid email address');
    }
  });

  it('requires the confirm email to match the email as typed', () => {
    const form = createCheckoutForm(valid({ confirmEmail: 'anna@example.com' }));
    expect(messageOf(form.controls.confirmEmail)).toBe('Email addresses do not match');
    form.controls.email.setValue('anna@example.com');
    expect(messageOf(form.controls.confirmEmail)).toBe('');
    form.controls.email.setValue('bob@example.com');
    expect(messageOf(form.controls.confirmEmail)).toBe('Email addresses do not match');
  });

  it('checks a restored confirm email against the restored email', () => {
    expect(createCheckoutForm(valid()).controls.confirmEmail.valid).toBe(true);
  });

  it('treats the phone number as optional and requires exactly nine digits when filled', () => {
    const phoneOf = (phone: string) => messageOf(createCheckoutForm(valid({ phone })).controls.phone);
    expect(phoneOf('')).toBe('');
    expect(phoneOf('123456789')).toBe('');
    for (const bad of ['12345678', '1234567890', '12345678a', '123 456 78']) {
      expect(phoneOf(bad)).toBe('Phone number must be exactly 9 digits');
    }
  });

  it('is valid once every required field is filled in and the terms are accepted', () => {
    expect(createCheckoutForm(valid()).valid).toBe(true);
    expect(createCheckoutForm(valid({ terms: false })).controls.terms.invalid).toBe(true);
  });
});
