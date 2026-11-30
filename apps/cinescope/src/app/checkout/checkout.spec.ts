import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter, Router } from '@angular/router';
import { Checkout } from './checkout';

const STORAGE_KEY = 'cinescope.booking';

describe('Checkout', () => {
  let fixture: ComponentFixture<Checkout>;
  let httpMock: HttpTestingController;
  let router: Router;
  let openToast: ReturnType<typeof vi.spyOn>;

  /** The element with the given identifier, or null when it is not in the page. */
  const element = <T extends Element = HTMLElement>(testId: string): T | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

  /** The element with the given identifier; the test fails when it is missing. */
  function required<T extends Element = HTMLElement>(testId: string): T {
    const found = element<T>(testId);
    if (found === null) {
      throw new Error(`No element with data-testid "${testId}"`);
    }
    return found;
  }

  const input = (testId: string): HTMLInputElement => required<HTMLInputElement>(testId);
  const text = (testId: string): string | null => element(testId)?.textContent?.trim() ?? null;

  function type(testId: string, value: string): void {
    input(testId).value = value;
    input(testId).dispatchEvent(new Event('input'));
  }

  function leave(testId: string): void {
    input(testId).dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  function fillValidForm(): void {
    type('first-name-input', 'Anna');
    type('last-name-input', 'Kowalska');
    type('email-input', 'anna.kowalska@example.com');
    type('confirm-email-input', 'anna.kowalska@example.com');
    type('phone-input', '123456789');
    required('terms-checkbox').querySelector('input')?.click();
    fixture.detectChanges();
  }

  function storedBooking(): Record<string, unknown> {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}');
  }

  function createCheckout(booking: object): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
    fixture = TestBed.createComponent(Checkout);
    fixture.detectChanges();
  }

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    openToast = vi.spyOn(TestBed.inject(MatSnackBar), 'openFromComponent').mockImplementation(() => undefined as never);
    createCheckout({ screeningId: 1, seats: ['R7C12'] });
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('shows the title, the labels with their asterisks and the pay button with the total', () => {
    expect(text('checkout-title')).toBe('Your details');
    expect(text('first-name-label')).toBe('First name *');
    expect(text('email-label')).toBe('Email *');
    expect(text('phone-label')).toBe('Phone number');
    expect(text('terms-label')).toBe('I accept the terms and conditions *');
    expect(text('pay-button')).toBe('Pay 32.00 PLN');
  });

  it('shows no message until a field is left', () => {
    type('first-name-input', 'A');
    fixture.detectChanges();
    expect(element('first-name-error')).toBeNull();

    leave('first-name-input');
    expect(text('first-name-error')).toBe('First name must be at least 2 characters');
  });

  it('keeps the message up to date as the value changes after leaving a field', () => {
    leave('email-input');
    expect(text('email-error')).toBe('Email is required');

    type('email-input', 'anna@example.com');
    fixture.detectChanges();
    expect(element('email-error')).toBeNull();
  });

  it('re-checks confirm email when email changes', () => {
    type('email-input', 'anna@example.com');
    type('confirm-email-input', 'anna@example.com');
    leave('confirm-email-input');
    expect(element('confirm-email-error')).toBeNull();

    type('email-input', 'anna@example.org');
    fixture.detectChanges();
    expect(text('confirm-email-error')).toBe('Email addresses do not match');
  });

  it('marks every field and does not send a request when the form is invalid', () => {
    required<HTMLButtonElement>('pay-button').click();
    fixture.detectChanges();

    expect(text('first-name-error')).toBe('First name is required');
    expect(text('last-name-error')).toBe('Last name is required');
    expect(text('email-error')).toBe('Email is required');
    expect(text('confirm-email-error')).toBe('Confirm email is required');
    expect(text('terms-error')).toBe('You must accept the terms and conditions');
    expect(element('phone-error')).toBeNull();
    expect(openToast).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: { message: 'The form contains errors' } }));
  });

  it('restores the typed values after going back and visiting the checkout again', () => {
    type('first-name-input', 'Anna');
    type('email-input', 'anna@example.com');
    fixture.detectChanges();

    expect(storedBooking()['checkout']).toMatchObject({ firstName: 'Anna', email: 'anna@example.com', terms: false });

    createCheckout(storedBooking());
    expect(input('first-name-input').value).toBe('Anna');
    expect(input('email-input').value).toBe('anna@example.com');
    expect(element('first-name-error')).toBeNull();
  });

  it('sends the reservation on a valid form and opens the confirmation on success', () => {
    fillValidForm();
    required<HTMLButtonElement>('pay-button').click();
    fixture.detectChanges();

    expect(required<HTMLButtonElement>('pay-button').disabled).toBe(true);
    expect(text('pay-button')).toBe('Processing…');

    const request = httpMock.expectOne('http://localhost:3000/reservations');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      screeningId: 1,
      seats: ['R7C12'],
      customer: {
        firstName: 'Anna',
        lastName: 'Kowalska',
        email: 'anna.kowalska@example.com',
        phone: '123456789',
      },
      totalPrice: 32,
    });
    request.flush({ id: 1 }, { status: 201, statusText: 'Created' });

    expect(storedBooking()['paidEmail']).toBe('anna.kowalska@example.com');
    expect(router.navigate).toHaveBeenCalledWith(['/confirmation']);
  });

  it('stays on the form with the values and shows a toast when the payment fails', () => {
    fillValidForm();
    required<HTMLButtonElement>('pay-button').click();
    fixture.detectChanges();

    httpMock
      .expectOne('http://localhost:3000/reservations')
      .flush('boom', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(required<HTMLButtonElement>('pay-button').disabled).toBe(false);
    expect(text('pay-button')).toBe('Pay 32.00 PLN');
    expect(input('first-name-input').value).toBe('Anna');
    expect(storedBooking()['paidEmail']).toBeUndefined();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(openToast).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ data: { message: 'Payment failed. Please try again.' } }),
    );
  });

  it('returns to the summary of the booking on Back', () => {
    required<HTMLButtonElement>('checkout-back-button').click();
    expect(router.navigate).toHaveBeenCalledWith(['/screenings', 1, 'summary']);
  });
});
