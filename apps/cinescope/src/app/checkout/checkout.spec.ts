import { provideNativeDateAdapter } from '@angular/material/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from '../app.routes';
import { BookingService } from '../booking.service';

describe('Checkout', () => {
  async function setup() {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(appRoutes), provideNativeDateAdapter()],
    });
    const booking = TestBed.inject(BookingService);
    booking.start(1);
    booking.setSeats(['R7C12', 'R15C1', 'R15C2']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/screenings/1/checkout');
    harness.detectChanges();
    const el = harness.routeNativeElement as HTMLElement;
    const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
    const type = (id: string, value: string, blur = true) => {
      const input = q(id) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      if (blur) input.dispatchEvent(new Event('blur'));
      harness.detectChanges();
    };
    return { harness, el, q, type, booking };
  }

  it('redirects without a booking', async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(appRoutes), provideNativeDateAdapter()] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/screenings/1/checkout');
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('validates, shows messages and pays', async () => {
    const { harness, q, type, booking } = await setup();
    expect(q('pay-button')?.textContent?.trim()).toBe('Pay 121.00 PLN');
    expect(q('first-name-label')?.textContent?.trim()).toBe('First name *');
    expect(q('phone-label')?.textContent?.trim()).toBe('Phone number');
    expect(q('first-name-error')).toBeNull();

    type('first-name-input', 'A');
    expect(q('first-name-error')?.textContent).toBe('First name must be at least 2 characters');
    type('first-name-input', '');
    expect(q('first-name-error')?.textContent).toBe('First name is required');
    type('email-input', 'a@.com');
    expect(q('email-error')?.textContent).toBe('Enter a valid email address');
    type('confirm-email-input', 'anna@example.com');
    expect(q('confirm-email-error')?.textContent).toBe('Email addresses do not match');
    type('email-input', 'anna@example.com');
    expect(q('confirm-email-error')).toBeNull();
    type('phone-input', '12345678');
    expect(q('phone-error')?.textContent).toBe('Phone number must be exactly 9 digits');
    expect(booking.booking()?.form.email).toBe('anna@example.com');

    (q('pay-button') as HTMLElement).click();
    harness.detectChanges();
    expect(q('last-name-error')?.textContent).toBe('Last name is required');
    expect(q('terms-error')?.textContent).toBe('You must accept the terms and conditions');
    await vi.waitFor(() => expect(document.querySelector('[data-testid="toast"]')?.textContent).toBe('The form contains errors'));

    type('first-name-input', 'Anna');
    type('last-name-input', 'Kowalska');
    type('phone-input', '123456789');
    (q('terms-checkbox')?.querySelector('input') as HTMLInputElement).click();
    harness.detectChanges();
    expect(q('terms-error')).toBeNull();

    const http = TestBed.inject(HttpTestingController);
    (q('pay-button') as HTMLElement).click();
    harness.detectChanges();
    const req = http.expectOne('http://localhost:3000/reservations');
    expect(req.request.body).toEqual({
      screeningId: 1,
      seats: ['R7C12', 'R15C1', 'R15C2'],
      customer: { firstName: 'Anna', lastName: 'Kowalska', email: 'anna@example.com', phone: '123456789' },
      totalPrice: 121,
    });
    expect(q('pay-button')?.textContent?.trim()).toBe('Processing…');
    expect((q('pay-button') as HTMLButtonElement).disabled).toBe(true);
    req.flush({ id: 1 });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/confirmation');
  });
});
