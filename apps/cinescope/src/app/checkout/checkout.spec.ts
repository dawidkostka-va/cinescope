import { provideHttpClient, withFetch } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from '../app.routes';
import { API_BASE_URL } from '../core/api.service';
import { Booking, BookingService } from '../core/booking';
import { Movie, Screening } from '../core/models';
import { ToastService } from '../core/toast';

const movie: Movie = {
  id: 1,
  title: 'The Silent Harbor',
  genre: 'Drama',
  runtimeMinutes: 128,
  format: 'PL subtitles',
};

const screening: Screening = {
  id: 1,
  movieId: 1,
  date: '2026-09-15',
  time: '16:00',
  occupiedSeats: [],
};

const paidOnce: Booking = { screeningId: 1, seats: ['R7C12'] };

describe('Checkout', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;
  let router: Router;
  let bookings: BookingService;
  let toast: ToastService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        provideNativeDateAdapter(),
        provideHttpClient(withFetch()),
        provideHttpClientTesting(),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    bookings = TestBed.inject(BookingService);
    toast = TestBed.inject(ToastService);
    vi.spyOn(toast, 'show');
    bookings.clear();
    bookings.save(paidOnce);
  });

  afterEach(() => {
    bookings.clear();
    httpMock.verify();
  });

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }

  async function open(): Promise<void> {
    harness = await RouterTestingHarness.create('/screenings/1/checkout');
    await settle();
  }

  function el(testId: string): HTMLElement | null {
    return (harness.fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${testId}"]`,
    );
  }

  function text(testId: string): string | null | undefined {
    return el(testId)?.textContent;
  }

  /** Types into a field, as the customer does, and leaves it. */
  function typeAndLeave(testId: string, value: string): void {
    const input = el(testId) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    harness.fixture.detectChanges();
  }

  function typeOnly(testId: string, value: string): void {
    const input = el(testId) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    harness.fixture.detectChanges();
  }

  function acceptTerms(): void {
    (el('terms-checkbox')?.querySelector('input') as HTMLInputElement).click();
    harness.fixture.detectChanges();
  }

  function fillValid(): void {
    typeOnly('first-name-input', 'Anna');
    typeOnly('last-name-input', 'Kowalska');
    typeOnly('email-input', 'anna.kowalska@example.com');
    typeOnly('confirm-email-input', 'anna.kowalska@example.com');
    typeOnly('phone-input', '123456789');
    acceptTerms();
  }

  function pay(): void {
    el('pay-button')?.click();
    harness.fixture.detectChanges();
  }

  it('shows the title, the labels and the pay button with the total', async () => {
    await open();

    expect(text('checkout-title')).toBe('Your details');
    expect(text('first-name-label')).toBe('First name *');
    expect(text('last-name-label')).toBe('Last name *');
    expect(text('email-label')).toBe('Email *');
    expect(text('confirm-email-label')).toBe('Confirm email *');
    expect(text('phone-label')).toBe('Phone number');
    expect(text('terms-label')).toBe('I accept the terms and conditions *');
    expect(text('pay-button')).toBe('Pay 32.00 PLN');
    expect(el('checkout-back-button')).not.toBeNull();
  });

  it('shows a message only after the field has been left', async () => {
    await open();
    expect(el('first-name-error')).toBeNull();

    typeOnly('first-name-input', 'A');
    expect(el('first-name-error')).toBeNull();

    typeAndLeave('first-name-input', 'A');
    expect(text('first-name-error')).toBe('First name must be at least 2 characters');

    typeOnly('first-name-input', 'Anna');
    expect(el('first-name-error')).toBeNull();
  });

  it('marks every field and shows the toast on an invalid pay, without a request', async () => {
    await open();

    pay();

    expect(text('first-name-error')).toBe('First name is required');
    expect(text('last-name-error')).toBe('Last name is required');
    expect(text('email-error')).toBe('Email is required');
    expect(text('confirm-email-error')).toBe('Confirm email is required');
    expect(text('terms-error')).toBe('You must accept the terms and conditions');
    expect(el('phone-error')).toBeNull();
    expect(toast.show).toHaveBeenCalledWith('The form contains errors');
    httpMock.expectNone(`${API_BASE_URL}/reservations`);
    expect(router.url).toBe('/screenings/1/checkout');
  });

  it('sends the reservation on a valid form and opens the confirmation', async () => {
    bookings.save({ screeningId: 1, seats: ['R15C1', 'R15C2', 'R7C12'] });
    await open();
    fillValid();

    pay();
    expect(el('pay-button')?.hasAttribute('disabled')).toBe(true);
    expect(text('pay-button')).toBe('Processing…');

    const request = httpMock.expectOne(`${API_BASE_URL}/reservations`);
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
    request.flush({ id: 1, ...request.request.body }, { status: 201, statusText: 'Created' });
    await settle();

    expect(router.url).toBe('/confirmation');
    expect(bookings.current()?.paidEmail).toBe('anna.kowalska@example.com');
  });

  it('stays on the form with its values and a toast when the payment fails', async () => {
    await open();
    fillValid();

    pay();
    httpMock
      .expectOne(`${API_BASE_URL}/reservations`)
      .flush({}, { status: 500, statusText: 'Server Error' });
    await settle();

    expect(router.url).toBe('/screenings/1/checkout');
    expect(toast.show).toHaveBeenCalledWith('Payment failed. Please try again.');
    expect(el('pay-button')?.hasAttribute('disabled')).toBe(false);
    expect(text('pay-button')).toBe('Pay 32.00 PLN');
    expect((el('first-name-input') as HTMLInputElement).value).toBe('Anna');
  });

  it('keeps the values in the booking, restores them on reload and goes back to the summary', async () => {
    await open();
    typeOnly('first-name-input', 'Anna');
    typeOnly('email-input', 'anna@example.com');
    acceptTerms();
    expect(bookings.current()?.checkout).toEqual(
      expect.objectContaining({ firstName: 'Anna', email: 'anna@example.com', terms: true }),
    );

    el('checkout-back-button')?.click();
    await settle();
    expect(router.url).toBe('/screenings/1/summary');
    httpMock.expectOne(`${API_BASE_URL}/screenings/1`).flush(screening);
    httpMock.expectOne(`${API_BASE_URL}/movies/1`).flush(movie);
    await settle();

    await harness.navigateByUrl('/screenings/1/checkout');
    await settle();
    expect((el('first-name-input') as HTMLInputElement).value).toBe('Anna');
    expect((el('email-input') as HTMLInputElement).value).toBe('anna@example.com');
    expect(el('first-name-error')).toBeNull();
  });
});
