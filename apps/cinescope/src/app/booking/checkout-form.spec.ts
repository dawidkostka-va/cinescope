import { CheckoutValues, emptyCheckout } from './booking-store';
import { hasErrors, validateCheckout } from './checkout-form';

function valid(overrides: Partial<CheckoutValues> = {}): CheckoutValues {
  return {
    firstName: 'Anna',
    lastName: 'Kowalska',
    email: 'anna@example.com',
    confirmEmail: 'anna@example.com',
    phone: '',
    termsAccepted: true,
    ...overrides,
  };
}

describe('checkout form validation', () => {
  it('accepts a complete form and an empty phone number', () => {
    expect(hasErrors(validateCheckout(valid()))).toBe(false);
  });

  it('requires names of at least two characters', () => {
    expect(validateCheckout(valid({ firstName: '' })).firstName).toBe('First name is required');
    expect(validateCheckout(valid({ firstName: 'A' })).firstName).toBe('First name must be at least 2 characters');
    expect(validateCheckout(valid({ lastName: '' })).lastName).toBe('Last name is required');
    expect(validateCheckout(valid({ lastName: 'K' })).lastName).toBe('Last name must be at least 2 characters');
    expect(validateCheckout(valid({ firstName: 'Al' })).firstName).toBeUndefined();
  });

  it('accepts only well-formed email addresses', () => {
    expect(validateCheckout(valid({ email: '' })).email).toBe('Email is required');
    for (const email of ['not-an-email', 'a@b', 'a@.com', 'a@b.', 'a b@c.de', 'a@@b.com']) {
      expect(validateCheckout(valid({ email })).email).toBe('Enter a valid email address');
    }
    expect(validateCheckout(valid({ email: 'anna@example.com' })).email).toBeUndefined();
  });

  it('requires confirm email to match email as typed', () => {
    expect(validateCheckout(valid({ confirmEmail: '' })).confirmEmail).toBe('Confirm email is required');
    expect(validateCheckout(valid({ confirmEmail: 'anna@example.org' })).confirmEmail).toBe(
      'Email addresses do not match',
    );
    // Compared as typed: an invalid email still has to be matched exactly.
    expect(validateCheckout(valid({ email: 'x', confirmEmail: 'x' })).confirmEmail).toBeUndefined();
    expect(validateCheckout(valid({ email: 'x', confirmEmail: 'X' })).confirmEmail).toBe(
      'Email addresses do not match',
    );
  });

  it('accepts an empty phone number, otherwise exactly nine digits', () => {
    expect(validateCheckout(valid({ phone: '' })).phone).toBeUndefined();
    expect(validateCheckout(valid({ phone: '123456789' })).phone).toBeUndefined();
    for (const phone of ['12345678', '1234567890', '12345 6789', '+48123456', 'abcdefghi']) {
      expect(validateCheckout(valid({ phone })).phone).toBe('Phone number must be exactly 9 digits');
    }
  });

  it('requires the terms to be accepted', () => {
    expect(validateCheckout(valid({ termsAccepted: false })).termsAccepted).toBe(
      'You must accept the terms and conditions',
    );
  });

  it('reports every failing field of an empty form', () => {
    const errors = validateCheckout(emptyCheckout());
    expect(hasErrors(errors)).toBe(true);
    expect(errors.phone).toBeUndefined();
    expect(errors.termsAccepted).toBe('You must accept the terms and conditions');
  });
});
