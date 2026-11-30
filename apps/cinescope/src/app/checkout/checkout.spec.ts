import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { Toast } from '../toast';
import { Checkout } from './checkout';

const STORAGE_KEY = 'cinescope.booking';
const RESERVATIONS_URL = 'http://localhost:3000/reservations';

describe('Checkout', () => {
  let fixture: ComponentFixture<Checkout>;
  let http: HttpTestingController;
  let router: Router;
  let toast: Toast;

  const query = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);
  const text = (testId: string): string | null => query(testId)?.textContent?.trim() ?? null;
  const value = (testId: string): string => (query(testId) as HTMLInputElement).value;
  const click = (element: HTMLElement | null) => {
    element?.click();
    fixture.detectChanges();
  };

  /** Renders the checkout with the booking in progress as it is in sessionStorage. */
  function render(): void {
    fixture = TestBed.createComponent(Checkout);
    fixture.detectChanges();
  }

  /** Types into a field, as the customer does: the input event, then re-render. */
  function type(testId: string, text: string): void {
    const input = query(testId) as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  /** The customer leaves a field. */
  function leave(testId: string): void {
    (query(testId) as HTMLInputElement).dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  /** Fills in every field with valid values. */
  function fillValid(): void {
    type('first-name-input', 'Anna');
    type('last-name-input', 'Kowalska');
    type('email-input', 'anna.kowalska@example.com');
    type('confirm-email-input', 'anna.kowalska@example.com');
    type('phone-input', '123456789');
    click(query('terms-checkbox')?.querySelector('input') ?? null);
  }

  /** Lets the pending request and navigation promises settle, then re-renders. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    // Seats R7C12 (32.00 PLN) and the couch R15C1-2 (89.00 PLN): a total of 121.00 PLN.
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ screeningId: 1, seats: ['R7C12', 'R15C1', 'R15C2'] }),
    );
    await TestBed.configureTestingModule({
      imports: [Checkout],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    toast = TestBed.inject(Toast);
    vi.spyOn(toast, 'show').mockImplementation(() => undefined);
  });

  afterEach(() => http.verify());

  it('shows the title, the labels with asterisks on the required fields and the pay button with the total', () => {
    render();

    expect(text('checkout-title')).toBe('Your details');
    expect(text('first-name-label')).toBe('First name *');
    expect(text('last-name-label')).toBe('Last name *');
    expect(text('email-label')).toBe('Email *');
    expect(text('confirm-email-label')).toBe('Confirm email *');
    expect(text('phone-label')).toBe('Phone number');
    expect(text('terms-label')).toBe('I accept the terms and conditions *');
    expect(query('terms-checkbox')).not.toBeNull();
    expect(text('pay-button')).toBe('Pay 121.00 PLN');
    expect(text('checkout-back-button')).toBe('Back');
  });

  it('shows no message until a field has been left, then the message of its rule', () => {
    render();

    type('first-name-input', 'A');
    expect(query('first-name-error')).toBeNull();

    leave('first-name-input');
    expect(text('first-name-error')).toBe('First name must be at least 2 characters');

    type('first-name-input', 'An');
    expect(query('first-name-error')).toBeNull();
  });

  it('shows the required message for an empty field that has been left', () => {
    render();

    leave('last-name-input');
    leave('confirm-email-input');

    expect(text('last-name-error')).toBe('Last name is required');
    expect(text('confirm-email-error')).toBe('Confirm email is required');
  });

  it('accepts only valid email addresses', () => {
    render();

    for (const [email, valid] of [
      ['anna@example.com', true],
      ['not-an-email', false],
      ['a@b', false],
      ['a@.com', false],
    ] as const) {
      type('email-input', email);
      leave('email-input');
      expect(query('email-error') === null).toBe(valid);
    }
    expect(text('email-error')).toBe('Enter a valid email address');
  });

  it('requires the confirmation to match the email, re-checking it when the email changes', () => {
    render();

    type('email-input', 'anna@example.com');
    type('confirm-email-input', 'anna@example.com');
    leave('confirm-email-input');
    expect(query('confirm-email-error')).toBeNull();

    type('email-input', 'anna@example.co');
    expect(text('confirm-email-error')).toBe('Email addresses do not match');
  });

  it('accepts an empty phone number and otherwise requires exactly 9 digits', () => {
    render();

    type('phone-input', '12345678');
    leave('phone-input');
    expect(text('phone-error')).toBe('Phone number must be exactly 9 digits');

    type('phone-input', '12345678a');
    expect(text('phone-error')).toBe('Phone number must be exactly 9 digits');

    type('phone-input', '123456789');
    expect(query('phone-error')).toBeNull();

    type('phone-input', '');
    expect(query('phone-error')).toBeNull();
  });

  it('requires the terms checkbox, which counts as left once it is toggled', () => {
    render();
    const checkbox = query('terms-checkbox')?.querySelector('input') ?? null;

    click(checkbox);
    expect(query('terms-error')).toBeNull();

    click(checkbox);
    expect(text('terms-error')).toBe('You must accept the terms and conditions');
  });

  it('Pay on an invalid form marks every field, shows the messages and the toast, and sends no request', () => {
    render();

    click(query('pay-button'));

    expect(toast.show).toHaveBeenCalledWith('The form contains errors');
    expect(text('first-name-error')).toBe('First name is required');
    expect(text('last-name-error')).toBe('Last name is required');
    expect(text('email-error')).toBe('Email is required');
    expect(text('confirm-email-error')).toBe('Confirm email is required');
    expect(text('terms-error')).toBe('You must accept the terms and conditions');
    expect(query('phone-error')).toBeNull();
    http.expectNone(RESERVATIONS_URL);
    expect(router.url).toBe('/');
  });

  it('Pay on a valid form sends the reservation, is disabled in flight and opens the confirmation on success', async () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    render();
    fillValid();

    click(query('pay-button'));

    expect((query('pay-button') as HTMLButtonElement).disabled).toBe(true);
    expect(text('pay-button')).toBe('Processing…');
    const request = http.expectOne(RESERVATIONS_URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      screeningId: 1,
      seats: ['R7C12', 'R15C1', 'R15C2'],
      customer: {
        firstName: 'Anna',
        lastName: 'Kowalska',
        email: 'anna.kowalska@example.com',
        phone: '123456789',
      },
      totalPrice: 121,
    });
    request.flush({ id: 7, ...request.request.body });
    await settle();

    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null')).toMatchObject({
      paidEmail: 'anna.kowalska@example.com',
    });
    expect(navigate).toHaveBeenCalledWith(['/confirmation']);
    expect(toast.show).not.toHaveBeenCalled();
  });

  it('a failed payment keeps the form, enables the pay button again and shows the toast', async () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    render();
    fillValid();

    click(query('pay-button'));
    http
      .expectOne(RESERVATIONS_URL)
      .flush('Server error', { status: 500, statusText: 'Internal Server Error' });
    await settle();

    expect(toast.show).toHaveBeenCalledWith('Payment failed. Please try again.');
    expect(navigate).not.toHaveBeenCalled();
    expect((query('pay-button') as HTMLButtonElement).disabled).toBe(false);
    expect(text('pay-button')).toBe('Pay 121.00 PLN');
    expect(value('first-name-input')).toBe('Anna');
    expect(value('phone-input')).toBe('123456789');
  });

  it('Back opens the summary of the screening', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    render();

    click(query('checkout-back-button'));

    expect(navigate).toHaveBeenCalledWith(['/screenings', 1, 'summary']);
  });

  it('keeps the values typed in the booking and restores them when the form is shown again', () => {
    render();
    type('first-name-input', 'Anna');
    type('phone-input', '123456789');

    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null').checkout).toMatchObject({
      firstName: 'Anna',
      phone: '123456789',
      terms: false,
    });

    fixture.destroy();
    render();

    expect(value('first-name-input')).toBe('Anna');
    expect(value('phone-input')).toBe('123456789');
    expect(value('last-name-input')).toBe('');
    // Messages appear only once a field has been left.
    expect(query('first-name-error')).toBeNull();
  });

  it('starts with an empty form when the booking has no checkout values', () => {
    render();

    expect(value('first-name-input')).toBe('');
    expect(value('email-input')).toBe('');
    expect((query('terms-checkbox')?.querySelector('input') as HTMLInputElement).checked).toBe(
      false,
    );
  });
});
