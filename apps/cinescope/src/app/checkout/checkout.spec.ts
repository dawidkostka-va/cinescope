import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Booking, BookingStore } from '../booking';
import { API_BASE_URL } from '../cinema-api';
import { ToastService } from '../toast';
import { Checkout } from './checkout';

describe('Checkout', () => {
  let http: HttpTestingController;
  let router: Router;
  let bookings: BookingStore;
  let toast: ToastService;
  let fixture: ComponentFixture<Checkout>;
  let root: HTMLElement;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [Checkout],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    bookings = TestBed.inject(BookingStore);
    toast = TestBed.inject(ToastService);
    vi.spyOn(toast, 'show').mockImplementation(() => undefined);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  /** Opens the checkout for a booking of screening 10 with seats R15C1, R15C2 (a couch, 89.00 PLN) and R7C12. */
  function setup(extra: Partial<Booking> = {}): void {
    bookings.write({ screeningId: 10, seats: ['R15C1', 'R15C2', 'R7C12'], ...extra });
    fixture = TestBed.createComponent(Checkout);
    fixture.detectChanges();
    root = fixture.nativeElement as HTMLElement;
  }

  function el<T extends HTMLElement = HTMLElement>(id: string): T {
    const found = root.querySelector<T>(`[data-testid="${id}"]`);
    if (!found) {
      throw new Error(`no element ${id}`);
    }
    return found;
  }

  function maybe(id: string): HTMLElement | null {
    return root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  }

  function text(id: string): string | null {
    return maybe(id)?.textContent?.trim() ?? null;
  }

  function type(id: string, value: string): void {
    const input = el<HTMLInputElement>(id);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function blur(id: string): void {
    el(id).dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  function clickTerms(): void {
    el<HTMLElement>('terms-checkbox').querySelector<HTMLInputElement>('input')?.click();
    fixture.detectChanges();
  }

  function fillValid(): void {
    type('first-name-input', 'Anna');
    type('last-name-input', 'Kowalska');
    type('email-input', 'anna.kowalska@example.com');
    type('confirm-email-input', 'anna.kowalska@example.com');
    type('phone-input', '123456789');
    clickTerms();
  }

  function pay(): void {
    el<HTMLButtonElement>('pay-button').click();
    fixture.detectChanges();
  }

  it('shows the title and a pay button with the booking total', () => {
    setup();

    expect(text('checkout-title')).toBe('Your details');
    expect(text('pay-button')).toBe('Pay 121.00 PLN');
    expect(maybe('terms-checkbox')).not.toBeNull();
  });

  it('labels the required fields with an asterisk and the phone field without one', () => {
    setup();

    expect(text('first-name-label')).toBe('First name *');
    expect(text('last-name-label')).toBe('Last name *');
    expect(text('email-label')).toBe('Email *');
    expect(text('confirm-email-label')).toBe('Confirm email *');
    expect(text('phone-label')).toBe('Phone number');
    expect(text('terms-label')).toBe('I accept the terms and conditions *');
  });

  it('shows no message until a field has been left, then updates as it changes', () => {
    setup();

    type('first-name-input', 'A');
    expect(maybe('first-name-error')).toBeNull();

    blur('first-name-input');
    expect(text('first-name-error')).toBe('First name must be at least 2 characters');

    type('first-name-input', 'Al');
    expect(maybe('first-name-error')).toBeNull();
  });

  it('shows the required message for an empty field that has been left', () => {
    setup();

    blur('last-name-input');

    expect(text('last-name-error')).toBe('Last name is required');
  });

  it('re-checks the confirmation when the email changes', () => {
    setup();
    type('email-input', 'anna@example.com');
    type('confirm-email-input', 'anna@example.com');
    blur('confirm-email-input');
    expect(maybe('confirm-email-error')).toBeNull();

    type('email-input', 'anna@example.org');

    expect(text('confirm-email-error')).toBe('Email addresses do not match');
  });

  it('marks the terms checkbox once it has been toggled', () => {
    setup();

    clickTerms();
    expect(maybe('terms-error')).toBeNull();

    clickTerms();
    expect(text('terms-error')).toBe('You must accept the terms and conditions');
  });

  it('marks every field, shows a toast and sends nothing when the form is invalid', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    setup();

    pay();

    expect(toast.show).toHaveBeenCalledWith('The form contains errors');
    expect(text('first-name-error')).toBe('First name is required');
    expect(text('email-error')).toBe('Email is required');
    expect(text('confirm-email-error')).toBe('Confirm email is required');
    expect(text('terms-error')).toBe('You must accept the terms and conditions');
    expect(maybe('phone-error')).toBeNull();
    http.expectNone(`${API_BASE_URL}/reservations`);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('posts the reservation, marks the booking paid and opens the confirmation on success', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    setup();
    fillValid();

    pay();

    const request = http.expectOne(`${API_BASE_URL}/reservations`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      screeningId: 10,
      seats: ['R7C12', 'R15C1', 'R15C2'],
      customer: {
        firstName: 'Anna',
        lastName: 'Kowalska',
        email: 'anna.kowalska@example.com',
        phone: '123456789',
      },
      totalPrice: 121,
    });
    expect(text('pay-button')).toBe('Processing…');
    expect(el<HTMLButtonElement>('pay-button').disabled).toBe(true);

    request.flush({ id: 1 });

    expect(bookings.read()?.paidEmail).toBe('anna.kowalska@example.com');
    expect(navigate).toHaveBeenCalledWith(['/confirmation']);
  });

  it('keeps the form and shows a toast when the payment fails', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    setup();
    fillValid();

    pay();
    http.expectOne(`${API_BASE_URL}/reservations`).flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(toast.show).toHaveBeenCalledWith('Payment failed. Please try again.');
    expect(el<HTMLButtonElement>('pay-button').disabled).toBe(false);
    expect(el<HTMLInputElement>('first-name-input').value).toBe('Anna');
    expect(bookings.read()?.paidEmail).toBeUndefined();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('restores the values from the booking and saves them as they are typed', () => {
    setup({
      checkout: {
        firstName: 'Anna',
        lastName: '',
        email: '',
        confirmEmail: '',
        phone: '',
        terms: false,
      },
    });

    expect(el<HTMLInputElement>('first-name-input').value).toBe('Anna');
    expect(maybe('first-name-error')).toBeNull();

    type('last-name-input', 'Kowalska');

    expect(bookings.read()?.checkout?.firstName).toBe('Anna');
    expect(bookings.read()?.checkout?.lastName).toBe('Kowalska');
    expect(bookings.read()?.seats).toEqual(['R15C1', 'R15C2', 'R7C12']);
  });

  it('starts with an empty form for a booking without values', () => {
    setup();

    expect(el<HTMLInputElement>('first-name-input').value).toBe('');
    expect(el<HTMLInputElement>('phone-input').value).toBe('');
  });

  it('returns to the summary on Back', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    setup();

    el<HTMLButtonElement>('checkout-back-button').click();

    expect(navigate).toHaveBeenCalledWith(['/screenings', 10, 'summary']);
  });
});
