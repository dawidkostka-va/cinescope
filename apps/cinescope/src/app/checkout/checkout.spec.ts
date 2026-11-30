import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type { Mock, MockInstance } from 'vitest';
import { Observable, of, throwError } from 'rxjs';
import { CinemaApi } from '../core/cinema-api';
import { NewReservation, Reservation } from '../core/cinema.models';
import { Toast } from '../core/toast';
import { Checkout } from './checkout';

/** Row 7 column 12 (32.00) and row 15 couch 1-2 (89.00): 121.00 PLN in total. */
const booking = {
  screeningId: 1,
  seats: [
    { row: 7, columnStart: 12, columnEnd: 12 },
    { row: 15, columnStart: 1, columnEnd: 2 },
  ],
};

const reservation: Reservation = {
  id: 9,
  screeningId: 1,
  seats: ['R7C12', 'R15C1', 'R15C2'],
  customer: {
    firstName: 'Anna',
    lastName: 'Kowalska',
    email: 'anna@example.com',
    phone: '',
  },
  totalPrice: 121,
};

describe('Checkout', () => {
  let fixture: ComponentFixture<Checkout>;
  let navigate: MockInstance;
  let toast: MockInstance;
  let post: Mock<(body: NewReservation) => Observable<Reservation>>;

  async function setUp(
    stored: unknown = booking,
    request: (body: NewReservation) => Observable<Reservation> = () => of(reservation),
  ): Promise<void> {
    sessionStorage.clear();
    sessionStorage.setItem('cinescope.booking', JSON.stringify(stored));
    post = vi.fn(request);
    await TestBed.configureTestingModule({
      imports: [Checkout],
      providers: [provideRouter([]), { provide: CinemaApi, useValue: { createReservation: post } }],
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    toast = vi.spyOn(TestBed.inject(Toast), 'show');
    fixture = TestBed.createComponent(Checkout);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const input = (testId: string): HTMLInputElement =>
    el().querySelector<HTMLInputElement>(`[data-testid="${testId}"]`) as HTMLInputElement;
  const text = (testId: string): string | null =>
    el().querySelector(`[data-testid="${testId}"]`)?.textContent?.trim() ?? null;
  const errorCount = (): number => el().querySelectorAll('[data-testid$="-error"]').length;

  function type(testId: string, value: string): void {
    const field = input(testId);
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function blur(testId: string): void {
    input(testId).dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  function fillValid(): void {
    type('first-name-input', 'Anna');
    type('last-name-input', 'Kowalska');
    type('email-input', 'anna@example.com');
    type('confirm-email-input', 'anna@example.com');
    type('phone-input', '123456789');
    el().querySelector<HTMLInputElement>('[data-testid="terms-checkbox"] input')?.click();
    fixture.detectChanges();
  }

  function pay(): void {
    el().querySelector<HTMLButtonElement>('[data-testid="pay-button"]')?.click();
    fixture.detectChanges();
  }

  it('shows the title, the labels with asterisks on the required fields, and the pay button', async () => {
    await setUp();
    expect(text('checkout-title')).toBe('Your details');
    expect(text('first-name-label')).toBe('First name *');
    expect(text('last-name-label')).toBe('Last name *');
    expect(text('email-label')).toBe('Email *');
    expect(text('confirm-email-label')).toBe('Confirm email *');
    expect(text('phone-label')).toBe('Phone number');
    expect(text('terms-label')).toBe('I accept the terms and conditions *');
    expect(text('pay-button')).toBe('Pay 121.00 PLN');
    expect(text('checkout-back-button')).toBe('Back');
  });

  it('shows no message until a field has been left', async () => {
    await setUp();
    type('first-name-input', 'A');
    expect(errorCount()).toBe(0);
    blur('first-name-input');
    expect(text('first-name-error')).toBe('First name must be at least 2 characters');
  });

  it('requires names of at least two characters', async () => {
    await setUp();
    blur('first-name-input');
    expect(text('first-name-error')).toBe('First name is required');
    type('last-name-input', 'K');
    blur('last-name-input');
    expect(text('last-name-error')).toBe('Last name must be at least 2 characters');
    type('last-name-input', 'Ko');
    expect(text('last-name-error')).toBeNull();
  });

  it('validates the email address and the confirmation against it', async () => {
    await setUp();
    type('email-input', 'not-an-email');
    blur('email-input');
    expect(text('email-error')).toBe('Enter a valid email address');
    type('email-input', 'anna@example.com');
    expect(text('email-error')).toBeNull();

    blur('confirm-email-input');
    expect(text('confirm-email-error')).toBe('Confirm email is required');
    type('confirm-email-input', 'anna@example.org');
    expect(text('confirm-email-error')).toBe('Email addresses do not match');
  });

  it('re-checks the confirmation when Email changes', async () => {
    await setUp();
    type('email-input', 'anna@example.com');
    type('confirm-email-input', 'anna@example.com');
    blur('confirm-email-input');
    expect(text('confirm-email-error')).toBeNull();

    type('email-input', 'anna@example.co');
    expect(text('confirm-email-error')).toBe('Email addresses do not match');
  });

  it('accepts an empty phone number and requires exactly nine digits otherwise', async () => {
    await setUp();
    blur('phone-input');
    expect(text('phone-error')).toBeNull();
    type('phone-input', '12345678');
    expect(text('phone-error')).toBe('Phone number must be exactly 9 digits');
    type('phone-input', '12345678a');
    expect(text('phone-error')).toBe('Phone number must be exactly 9 digits');
    type('phone-input', '123456789');
    expect(text('phone-error')).toBeNull();
  });

  it('requires the terms checkbox, which counts as left once toggled', async () => {
    await setUp();
    const box = el().querySelector<HTMLInputElement>('[data-testid="terms-checkbox"] input');
    box?.click();
    fixture.detectChanges();
    expect(text('terms-error')).toBeNull();
    box?.click();
    fixture.detectChanges();
    expect(text('terms-error')).toBe('You must accept the terms and conditions');
  });

  it('marks every field and does not send anything for an invalid form', async () => {
    await setUp();
    pay();
    expect(post).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith('The form contains errors');
    expect(text('first-name-error')).toBe('First name is required');
    expect(text('email-error')).toBe('Email is required');
    expect(text('confirm-email-error')).toBe('Confirm email is required');
    expect(text('terms-error')).toBe('You must accept the terms and conditions');
    expect(text('phone-error')).toBeNull();
  });

  it('sends the reservation for a valid form and opens the confirmation', async () => {
    await setUp();
    fillValid();
    pay();
    expect(post).toHaveBeenCalledWith({
      screeningId: 1,
      seats: ['R7C12', 'R15C1', 'R15C2'],
      customer: {
        firstName: 'Anna',
        lastName: 'Kowalska',
        email: 'anna@example.com',
        phone: '123456789',
      },
      totalPrice: 121,
    });
    expect(navigate).toHaveBeenCalledWith('/confirmation');
    expect(JSON.parse(sessionStorage.getItem('cinescope.booking') ?? 'null')).toMatchObject({
      paidEmail: 'anna@example.com',
    });
  });

  it('keeps the form and shows a toast when the payment fails', async () => {
    await setUp(booking, () => throwError(() => new Error('500')));
    fillValid();
    pay();
    expect(toast).toHaveBeenCalledWith('Payment failed. Please try again.');
    expect(navigate).not.toHaveBeenCalled();
    expect(input('first-name-input').value).toBe('Anna');
    expect(text('pay-button')).toBe('Pay 121.00 PLN');
    expect(el().querySelector<HTMLButtonElement>('[data-testid="pay-button"]')?.disabled).toBe(
      false,
    );
  });

  it('keeps the typed values in the booking and restores them', async () => {
    await setUp();
    type('first-name-input', 'Anna');
    type('email-input', 'anna@example.com');
    const saved = JSON.parse(sessionStorage.getItem('cinescope.booking') ?? 'null');
    expect(saved.checkout).toMatchObject({ firstName: 'Anna', email: 'anna@example.com' });

    fixture.destroy();
    fixture = TestBed.createComponent(Checkout);
    fixture.detectChanges();
    expect(input('first-name-input').value).toBe('Anna');
    expect(input('email-input').value).toBe('anna@example.com');
    expect(errorCount()).toBe(0);
  });
});
