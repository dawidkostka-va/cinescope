import { vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Booking, readBooking, writeBooking } from '../booking/booking';
import { ToastService } from '../toast/toast';
import { CheckoutComponent } from './checkout.component';

const BOOKING: Booking = {
  screeningId: 1,
  items: [{ kind: 'seat', row: 7, column: 12 }],
};

function query<T extends Element = HTMLElement>(fixture: ComponentFixture<unknown>, testId: string): T | null {
  return (fixture.nativeElement as HTMLElement).querySelector<T>(`[data-testid="${testId}"]`);
}

describe('CheckoutComponent', () => {
  let fixture: ComponentFixture<CheckoutComponent>;
  let http: HttpTestingController;
  let toasts: { show: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    sessionStorage.clear();
    writeBooking(BOOKING);
    toasts = { show: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [CheckoutComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ToastService, useValue: toasts },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(CheckoutComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => sessionStorage.clear());

  it('renders the title, the labels and the pay button with the booking total', () => {
    expect(query(fixture, 'checkout-title')?.textContent?.trim()).toBe('Your details');
    expect(query(fixture, 'first-name-label')?.textContent?.trim()).toBe('First name *');
    expect(query(fixture, 'phone-label')?.textContent?.trim()).toBe('Phone number');
    expect(query(fixture, 'terms-label')?.textContent?.trim()).toBe('I accept the terms and conditions *');
    expect(query(fixture, 'pay-button')?.textContent?.trim()).toBe('Pay 32.00 PLN');
  });

  it('shows no message until a field is left or pay is clicked', () => {
    expect(query(fixture, 'first-name-error')).toBeNull();
    query(fixture, 'first-name-input')?.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(query(fixture, 'first-name-error')?.textContent?.trim()).toBe('First name is required');
    expect(query(fixture, 'last-name-error')).toBeNull();
  });

  it('marks every field and toasts when paying an invalid form, without sending a request', () => {
    query<HTMLButtonElement>(fixture, 'pay-button')?.click();
    fixture.detectChanges();
    expect(query(fixture, 'email-error')?.textContent?.trim()).toBe('Email is required');
    expect(query(fixture, 'terms-error')).not.toBeNull();
    expect(toasts.show).toHaveBeenCalledWith('The form contains errors');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    http.expectNone('http://localhost:3000/reservations');
  });

  it('sends the reservation on a valid form, then opens the confirmation', () => {
    fixture.componentInstance.form.setValue({
      firstName: 'Anna',
      lastName: 'Kowalska',
      email: 'anna@example.com',
      confirmEmail: 'anna@example.com',
      phone: '',
      terms: true,
    });
    query<HTMLButtonElement>(fixture, 'pay-button')?.click();
    fixture.detectChanges();

    const request = http.expectOne('http://localhost:3000/reservations');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      screeningId: 1,
      seats: ['R7C12'],
      customer: { firstName: 'Anna', lastName: 'Kowalska', email: 'anna@example.com', phone: '' },
      totalPrice: 32,
    });
    fixture.detectChanges();
    expect(query<HTMLButtonElement>(fixture, 'pay-button')?.disabled).toBe(true);
    expect(query(fixture, 'pay-button')?.textContent?.trim()).toBe('Processing…');

    request.flush({ id: 9 });
    expect(readBooking()?.paidEmail).toBe('anna@example.com');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/confirmation');
  });

  it('stays on the form and toasts when the payment fails', () => {
    fixture.componentInstance.form.setValue({
      firstName: 'Anna',
      lastName: 'Kowalska',
      email: 'anna@example.com',
      confirmEmail: 'anna@example.com',
      phone: '',
      terms: true,
    });
    query<HTMLButtonElement>(fixture, 'pay-button')?.click();
    http.expectOne('http://localhost:3000/reservations').flush('boom', { status: 500, statusText: 'Error' });
    fixture.detectChanges();

    expect(toasts.show).toHaveBeenCalledWith('Payment failed. Please try again.');
    expect(query<HTMLButtonElement>(fixture, 'pay-button')?.disabled).toBe(false);
    expect(query<HTMLInputElement>(fixture, 'email-input')?.value).toBe('anna@example.com');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('keeps the typed values in the booking', () => {
    const input = query<HTMLInputElement>(fixture, 'first-name-input');
    if (input) {
      input.value = 'Anna';
      input.dispatchEvent(new Event('input'));
    }
    expect(readBooking()?.checkout?.firstName).toBe('Anna');
  });
});
