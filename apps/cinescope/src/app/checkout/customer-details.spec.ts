import { CustomerDetails } from '../booking/booking';
import { detailErrors, EMPTY_DETAILS, hasErrors } from './customer-details';

const VALID: CustomerDetails = {
  firstName: 'Anna',
  lastName: 'Kowalska',
  email: 'anna@example.com',
  confirmEmail: 'anna@example.com',
  phone: '',
  terms: true,
};

describe('checkout validation', () => {
  it('accepts valid details, with an empty phone number', () => {
    expect(hasErrors(detailErrors(VALID))).toBe(false);
  });

  it('requires names of at least 2 characters', () => {
    const errors = detailErrors({ ...VALID, firstName: '', lastName: 'K' });
    expect(errors.firstName).toBe('First name is required');
    expect(errors.lastName).toBe('Last name must be at least 2 characters');
    expect(detailErrors({ ...VALID, firstName: 'Al' }).firstName).toBeUndefined();
  });

  it('does not trim values before checking the length', () => {
    expect(detailErrors({ ...VALID, firstName: ' A' }).firstName).toBeUndefined();
    expect(detailErrors({ ...VALID, firstName: '  ' }).firstName).toBeUndefined();
  });

  it('accepts valid email addresses and rejects invalid ones', () => {
    for (const email of ['anna@example.com', 'a@b.c']) {
      expect(detailErrors({ ...VALID, email, confirmEmail: email }).email).toBeUndefined();
    }
    for (const email of ['not-an-email', 'a@b', 'a@.com', 'a b@example.com', 'a@@example.com']) {
      expect(detailErrors({ ...VALID, email, confirmEmail: email }).email).toBe('Enter a valid email address');
    }
    expect(detailErrors({ ...EMPTY_DETAILS }).email).toBe('Email is required');
  });

  it('requires confirm email to match email as typed, even when email is invalid', () => {
    expect(detailErrors({ ...VALID, confirmEmail: 'anna@example.org' }).confirmEmail).toBe(
      'Email addresses do not match',
    );
    expect(detailErrors({ ...VALID, email: 'a@b', confirmEmail: 'a@b' }).confirmEmail).toBeUndefined();
    expect(detailErrors({ ...VALID, confirmEmail: '' }).confirmEmail).toBe('Confirm email is required');
  });

  it('accepts an empty phone number, and otherwise requires exactly 9 digits', () => {
    expect(detailErrors({ ...VALID, phone: '' }).phone).toBeUndefined();
    expect(detailErrors({ ...VALID, phone: '123456789' }).phone).toBeUndefined();
    for (const phone of ['12345678', '1234567890', '12345678a', '123 45678']) {
      expect(detailErrors({ ...VALID, phone }).phone).toBe('Phone number must be exactly 9 digits');
    }
  });

  it('requires the terms checkbox', () => {
    expect(detailErrors({ ...VALID, terms: false }).terms).toBe('You must accept the terms and conditions');
  });
});
