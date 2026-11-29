import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BookingService } from '../core/booking.service';
import { makeItem } from '../core/seats';
import { ToastService } from '../core/toast.service';
import { Checkout } from './checkout';

function setup() {
  sessionStorage.clear();
  const toast = { show: vi.fn() };
  const router = { navigateByUrl: vi.fn(), navigate: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '1' } } } },
      { provide: ToastService, useValue: toast },
      { provide: Router, useValue: router },
    ],
  });
  const booking = TestBed.inject(BookingService);
  booking.startFor(1);
  booking.toggle(makeItem(7, 12));
  booking.toggle(makeItem(15, 1));
  const fixture = TestBed.createComponent(Checkout);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const el = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const type = (id: string, value: string, blur = true) => {
    const input = el(id) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    if (blur) input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  };
  return { fixture, el, type, toast, router, booking, http: TestBed.inject(HttpTestingController) };
}

describe('Checkout', () => {
  it('shows labels, total and no messages initially', () => {
    const { el } = setup();
    expect(el('first-name-label')!.textContent).toBe('First name *');
    expect(el('phone-label')!.textContent).toBe('Phone number');
    expect(el('pay-button')!.textContent!.trim()).toBe('Pay 121.00 PLN');
    expect(el('first-name-error')).toBeNull();
  });

  it('validates fields after blur', () => {
    const { el, type } = setup();
    type('first-name-input', '');
    expect(el('first-name-error')!.textContent).toBe('First name is required');
    type('first-name-input', 'A');
    expect(el('first-name-error')!.textContent).toBe('First name must be at least 2 characters');
    type('first-name-input', 'An');
    expect(el('first-name-error')).toBeNull();
    type('email-input', 'a@.com');
    expect(el('email-error')!.textContent).toBe('Enter a valid email address');
    type('confirm-email-input', 'a@.com');
    expect(el('confirm-email-error')).toBeNull();
    type('email-input', 'a@b.com');
    expect(el('confirm-email-error')!.textContent).toBe('Email addresses do not match');
    type('phone-input', '12345678');
    expect(el('phone-error')!.textContent).toBe('Phone number must be exactly 9 digits');
    type('phone-input', '');
    expect(el('phone-error')).toBeNull();
  });

  it('rejects an invalid form on pay', () => {
    const { el, fixture, toast, http } = setup();
    el('pay-button')!.click();
    fixture.detectChanges();
    expect(toast.show).toHaveBeenCalledWith('The form contains errors');
    expect(el('last-name-error')!.textContent).toBe('Last name is required');
    expect(el('confirm-email-error')!.textContent).toBe('Confirm email is required');
    expect(el('terms-error')!.textContent).toBe('You must accept the terms and conditions');
    http.expectNone('http://localhost:3000/reservations');
  });

  it('pays with a valid form and keeps values in the booking', () => {
    const { el, type, fixture, http, router, booking, toast } = setup();
    type('first-name-input', 'Anna');
    type('last-name-input', 'Kowalska');
    type('email-input', 'anna@example.com');
    type('confirm-email-input', 'anna@example.com');
    type('phone-input', '123456789');
    (el('terms-checkbox')!.querySelector('input') as HTMLInputElement).click();
    fixture.detectChanges();
    expect(booking.booking()?.form.firstName).toBe('Anna');
    expect(booking.booking()?.form.terms).toBe(true);

    el('pay-button')!.click();
    fixture.detectChanges();
    expect(el('pay-button')!.textContent!.trim()).toBe('Processing…');
    expect((el('pay-button') as HTMLButtonElement).disabled).toBe(true);
    const req = http.expectOne('http://localhost:3000/reservations');
    expect(req.request.body).toEqual({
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
    req.flush('', { status: 500, statusText: 'err' });
    fixture.detectChanges();
    expect(toast.show).toHaveBeenCalledWith('Payment failed. Please try again.');
    expect((el('pay-button') as HTMLButtonElement).disabled).toBe(false);

    el('pay-button')!.click();
    http.expectOne('http://localhost:3000/reservations').flush({ id: 1 });
    expect(booking.booking()?.paid).toBe(true);
    expect(booking.booking()?.paidEmail).toBe('anna@example.com');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/confirmation');
  });
});
