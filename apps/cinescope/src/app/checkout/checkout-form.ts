import { AbstractControl, FormControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { CheckoutValues } from '../booking/booking';

/** An email address: no spaces or `@` around one `@`, and a dot with characters on both sides in the domain. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Exactly nine digits. */
const PHONE_PATTERN = /^\d{9}$/;

/** A text rule returns the message for an invalid value, or null when the value is valid. */
type TextRule = (value: string, control: AbstractControl) => string | null;

/** Turns a text rule into a validator; the message is kept as the only error. */
function textValidator(rule: TextRule): ValidatorFn {
  return (control) => {
    const message = rule(control.value, control);
    return message === null ? null : { message };
  };
}

function nameRule(label: string): TextRule {
  return (value) => {
    if (value === '') {
      return `${label} is required`;
    }
    return value.length < 2 ? `${label} must be at least 2 characters` : null;
  };
}

const emailRule: TextRule = (value) => {
  if (value === '') {
    return 'Email is required';
  }
  return EMAIL_PATTERN.test(value) ? null : 'Enter a valid email address';
};

const confirmEmailRule: TextRule = (value, control) => {
  if (value === '') {
    return 'Confirm email is required';
  }
  return value === control.parent?.get('email')?.value ? null : 'Email addresses do not match';
};

const phoneRule: TextRule = (value) => {
  // The phone number is optional; only a filled one is checked.
  if (value === '') {
    return null;
  }
  return PHONE_PATTERN.test(value) ? null : 'Phone number must be exactly 9 digits';
};

/**
 * Builds the checkout form with the given values. The confirm email check depends on the email
 * field, so it is re-evaluated whenever the email changes.
 */
export function createCheckoutForm(values: CheckoutValues): FormGroup<{
  firstName: FormControl<string>;
  lastName: FormControl<string>;
  email: FormControl<string>;
  confirmEmail: FormControl<string>;
  phone: FormControl<string>;
  terms: FormControl<boolean>;
}> {
  const form = new FormGroup({
    firstName: new FormControl(values.firstName, {
      nonNullable: true,
      validators: textValidator(nameRule('First name')),
    }),
    lastName: new FormControl(values.lastName, {
      nonNullable: true,
      validators: textValidator(nameRule('Last name')),
    }),
    email: new FormControl(values.email, { nonNullable: true, validators: textValidator(emailRule) }),
    confirmEmail: new FormControl(values.confirmEmail, {
      nonNullable: true,
      validators: textValidator(confirmEmailRule),
    }),
    phone: new FormControl(values.phone, { nonNullable: true, validators: textValidator(phoneRule) }),
    terms: new FormControl(values.terms, { nonNullable: true, validators: Validators.requiredTrue }),
  });

  // Validators run before the controls join the group, so the confirm email check is evaluated again here.
  form.controls.confirmEmail.updateValueAndValidity({ emitEvent: false });
  form.controls.email.valueChanges.subscribe(() =>
    form.controls.confirmEmail.updateValueAndValidity({ emitEvent: false }),
  );
  return form;
}

/** The message of a text field's failing rule, or an empty string when the field is valid. */
export function messageOf(control: AbstractControl): string {
  const errors: ValidationErrors | null = control.errors;
  return typeof errors?.['message'] === 'string' ? errors['message'] : '';
}
