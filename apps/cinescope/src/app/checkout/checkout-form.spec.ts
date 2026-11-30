import { CheckoutValues, EMPTY_CHECKOUT_VALUES, validateCheckout } from './checkout-form';

const valid: CheckoutValues = {
  firstName: 'Anna',
  lastName: 'Kowalska',
  email: 'anna.kowalska@example.com',
  confirmEmail: 'anna.kowalska@example.com',
  phone: '123456789',
  terms: true,
};

describe('validateCheckout', () => {
  it('accepts a complete form', () => {
    expect(validateCheckout(valid)).toEqual({});
  });

  it('requires the terms and the phone number is optional', () => {
    expect(validateCheckout({ ...valid, phone: '', terms: false })).toEqual({
      terms: 'You must accept the terms and conditions',
    });
  });

  it('reports a required field that is empty with its label, once per field', () => {
    expect(validateCheckout(EMPTY_CHECKOUT_VALUES)).toEqual({
      firstName: 'First name is required',
      lastName: 'Last name is required',
      email: 'Email is required',
      confirmEmail: 'Confirm email is required',
      terms: 'You must accept the terms and conditions',
    });
  });

  it('requires names of at least two characters', () => {
    expect(validateCheckout({ ...valid, firstName: 'A', lastName: 'K' })).toEqual({
      firstName: 'First name must be at least 2 characters',
      lastName: 'Last name must be at least 2 characters',
    });
    expect(validateCheckout({ ...valid, firstName: 'Al' })).toEqual({});
  });

  it.each(['anna@example.com', 'a@b.c', 'x.y@sub.example.pl'])('accepts the email %s', (email) => {
    expect(validateCheckout({ ...valid, email, confirmEmail: email })).toEqual({});
  });

  it.each(['not-an-email', 'a@b', 'a@.com', 'a b@example.com', 'a@exa mple.com', 'a@@example.com', '@example.com'])(
    'rejects the email %s',
    (email) => {
      expect(validateCheckout({ ...valid, email, confirmEmail: email })).toEqual({
        email: 'Enter a valid email address',
      });
    },
  );

  it('requires the confirmation to match the email as typed', () => {
    expect(validateCheckout({ ...valid, confirmEmail: 'anna.kowalska@example.com ' })).toEqual({
      confirmEmail: 'Email addresses do not match',
    });
    // The confirmation is compared even when the email itself is invalid.
    expect(validateCheckout({ ...valid, email: 'a@b', confirmEmail: 'a@c' })).toEqual({
      email: 'Enter a valid email address',
      confirmEmail: 'Email addresses do not match',
    });
  });

  it('accepts an empty phone number and exactly nine digits', () => {
    expect(validateCheckout({ ...valid, phone: '' })).toEqual({});
    expect(validateCheckout({ ...valid, phone: '000000000' })).toEqual({});
  });

  it.each(['12345678', '1234567890', '12345678a', '123 456 78', '+48123456789'])(
    'rejects the phone number %s',
    (phone) => {
      expect(validateCheckout({ ...valid, phone })).toEqual({
        phone: 'Phone number must be exactly 9 digits',
      });
    },
  );
});
