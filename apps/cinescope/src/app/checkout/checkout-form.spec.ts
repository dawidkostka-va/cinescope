import { CheckoutField, createCheckoutForm, EMPTY_CHECKOUT, errorMessage } from './checkout-form';

function formWith(values: Partial<typeof EMPTY_CHECKOUT>) {
  return createCheckoutForm({ ...EMPTY_CHECKOUT, ...values });
}

describe('checkout form validation', () => {
  it('requires first and last name to be at least 2 characters', () => {
    const form = formWith({});
    expect(form.controls.firstName.hasError('required')).toBe(true);

    form.controls.firstName.setValue('A');
    expect(form.controls.firstName.hasError('minlength')).toBe(true);

    form.controls.firstName.setValue('An');
    expect(form.controls.firstName.valid).toBe(true);

    form.controls.lastName.setValue('K');
    expect(form.controls.lastName.hasError('minlength')).toBe(true);
  });

  it('does not trim values before validating them', () => {
    const form = formWith({ firstName: ' A ' });
    expect(form.controls.firstName.valid).toBe(true);
  });

  it.each(['anna@example.com', 'a.b@c.d.pl'])('accepts the valid email %s', (email) => {
    expect(formWith({ email }).controls.email.valid).toBe(true);
  });

  it.each(['not-an-email', 'a@b', 'a@.com', '@example.com', 'a b@example.com', 'a@b@example.com', 'a@example.'])(
    'rejects the invalid email %s',
    (email) => {
      expect(formWith({ email }).controls.email.hasError('pattern')).toBe(true);
    },
  );

  it('requires the email and the confirmation to match as typed', () => {
    const form = formWith({ email: 'anna@example.com', confirmEmail: 'anna@example.com' });
    expect(form.controls.confirmEmail.valid).toBe(true);

    form.controls.email.setValue('anna@example.org');
    form.controls.confirmEmail.updateValueAndValidity();
    expect(form.controls.confirmEmail.hasError('mismatch')).toBe(true);
  });

  it('compares the confirmation with an invalid email too', () => {
    const form = formWith({ email: 'not-an-email', confirmEmail: 'not-an-email' });
    expect(form.controls.confirmEmail.valid).toBe(true);
  });

  it('treats the phone number as optional, and as exactly 9 digits when filled', () => {
    expect(formWith({ phone: '' }).controls.phone.valid).toBe(true);
    expect(formWith({ phone: '123456789' }).controls.phone.valid).toBe(true);
    for (const phone of ['12345678', '1234567890', '12345 6789', '12345678a', '+123456789']) {
      expect(formWith({ phone }).controls.phone.hasError('pattern')).toBe(true);
    }
  });

  it('requires the terms checkbox', () => {
    expect(formWith({}).controls.terms.valid).toBe(false);
    expect(formWith({ terms: true }).controls.terms.valid).toBe(true);
  });
});

describe('errorMessage', () => {
  const messageFor = (field: CheckoutField, values: Partial<typeof EMPTY_CHECKOUT>) => {
    const form = formWith(values);
    return errorMessage(field, form.controls[field].errors);
  };

  it('asks for an empty required field by its label, without the asterisk', () => {
    expect(messageFor('firstName', {})).toBe('First name is required');
    expect(messageFor('lastName', {})).toBe('Last name is required');
    expect(messageFor('email', {})).toBe('Email is required');
    expect(messageFor('confirmEmail', {})).toBe('Confirm email is required');
  });

  it('states the rule for a field that breaks it', () => {
    expect(messageFor('firstName', { firstName: 'A' })).toBe('First name must be at least 2 characters');
    expect(messageFor('lastName', { lastName: 'K' })).toBe('Last name must be at least 2 characters');
    expect(messageFor('email', { email: 'a@b' })).toBe('Enter a valid email address');
    expect(messageFor('confirmEmail', { email: 'a@example.com', confirmEmail: 'a@example.co' })).toBe(
      'Email addresses do not match',
    );
    expect(messageFor('phone', { phone: '12' })).toBe('Phone number must be exactly 9 digits');
    expect(messageFor('terms', {})).toBe('You must accept the terms and conditions');
  });

  it('shows one message per field, and none for a valid field', () => {
    expect(messageFor('confirmEmail', { email: 'a@example.com', confirmEmail: '' })).toBe('Confirm email is required');
    expect(messageFor('firstName', { firstName: 'Anna' })).toBeNull();
    expect(errorMessage('phone', null)).toBeNull();
  });
});
