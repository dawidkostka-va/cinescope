import { CheckoutValues } from '../core/booking';
import { EMPTY_CHECKOUT, checkoutErrors, isValidEmail } from './checkout-rules';

const valid: CheckoutValues = {
  firstName: 'Anna',
  lastName: 'Kowalska',
  email: 'anna@example.com',
  confirmEmail: 'anna@example.com',
  phone: '123456789',
  terms: true,
};

describe('checkout rules', () => {
  it('accepts valid email addresses', () => {
    expect(isValidEmail('anna@example.com')).toBe(true);
    expect(isValidEmail('anna.kowalska@mail.example.pl')).toBe(true);
  });

  it.each(['not-an-email', 'a@b', 'a@.com', '@example.com', 'a b@example.com', 'a@b c.com'])(
    'rejects %s as an email address',
    (value) => {
      expect(isValidEmail(value)).toBe(false);
    },
  );

  it('has no messages for valid values', () => {
    expect(checkoutErrors(valid)).toEqual({});
  });

  it('asks for every required field when they are empty', () => {
    expect(checkoutErrors(EMPTY_CHECKOUT)).toEqual({
      firstName: 'First name is required',
      lastName: 'Last name is required',
      email: 'Email is required',
      confirmEmail: 'Confirm email is required',
      terms: 'You must accept the terms and conditions',
    });
  });

  it('requires names of at least two characters', () => {
    expect(checkoutErrors({ ...valid, firstName: 'A', lastName: 'K' })).toEqual({
      firstName: 'First name must be at least 2 characters',
      lastName: 'Last name must be at least 2 characters',
    });
  });

  it('rejects an invalid email and a confirmation that does not match it as typed', () => {
    expect(checkoutErrors({ ...valid, email: 'not-an-email', confirmEmail: 'not-an-email' })).toEqual(
      { email: 'Enter a valid email address' },
    );
    expect(checkoutErrors({ ...valid, confirmEmail: 'Anna@example.com' })).toEqual({
      confirmEmail: 'Email addresses do not match',
    });
  });

  it('treats an empty phone as valid and otherwise requires exactly 9 digits', () => {
    expect(checkoutErrors({ ...valid, phone: '' })).toEqual({});
    expect(checkoutErrors({ ...valid, phone: '12345678' })).toEqual({
      phone: 'Phone number must be exactly 9 digits',
    });
    expect(checkoutErrors({ ...valid, phone: '1234567890' })).toEqual({
      phone: 'Phone number must be exactly 9 digits',
    });
    expect(checkoutErrors({ ...valid, phone: '12345678a' })).toEqual({
      phone: 'Phone number must be exactly 9 digits',
    });
  });

  it('requires the terms to be accepted', () => {
    expect(checkoutErrors({ ...valid, terms: false })).toEqual({
      terms: 'You must accept the terms and conditions',
    });
  });
});
