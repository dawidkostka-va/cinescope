import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { BookingService } from '../core/booking.service';
import { ToastService } from '../core/toast.service';
import { Checkout } from './checkout';

describe('Checkout', () => {
  const setup = () => {
    sessionStorage.clear();
    const toast = { show: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ToastService, useValue: toast },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map([['id', '1']]) } } },
      ],
    });
    const booking = TestBed.inject(BookingService);
    booking.startFor(1);
    booking.setSeats(['R7C12', 'R15C1', 'R15C2']);
    const fixture = TestBed.createComponent(Checkout);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const byId = (id: string) => el.querySelector<HTMLElement>(`[data-testid=${id}]`);
    const type = (id: string, value: string) => {
      const input = byId(id) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      fixture.detectChanges();
    };
    return { fixture, el, byId, type, toast, booking };
  };

  it('shows the total on the pay button and no messages initially', () => {
    const { byId } = setup();
    expect(byId('pay-button')?.textContent?.trim()).toBe('Pay 121.00 PLN');
    expect(byId('first-name-error')).toBeNull();
  });

  it('validates fields after they are left', () => {
    const { byId, type } = setup();
    type('first-name-input', '');
    expect(byId('first-name-error')?.textContent).toBe('First name is required');
    type('first-name-input', 'A');
    expect(byId('first-name-error')?.textContent).toBe('First name must be at least 2 characters');
    type('first-name-input', 'Anna');
    expect(byId('first-name-error')).toBeNull();
    type('email-input', 'a@.com');
    expect(byId('email-error')?.textContent).toBe('Enter a valid email address');
    type('email-input', 'anna@example.com');
    expect(byId('email-error')).toBeNull();
    type('confirm-email-input', 'anna@example.org');
    expect(byId('confirm-email-error')?.textContent).toBe('Email addresses do not match');
    type('email-input', 'anna@example.org');
    expect(byId('confirm-email-error')).toBeNull();
    type('phone-input', '12345678');
    expect(byId('phone-error')?.textContent).toBe('Phone number must be exactly 9 digits');
    type('phone-input', '');
    expect(byId('phone-error')).toBeNull();
  });

  it('refuses to pay an invalid form', () => {
    const { byId, toast, fixture } = setup();
    byId('pay-button')!.click();
    fixture.detectChanges();
    expect(toast.show).toHaveBeenCalledWith('The form contains errors');
    expect(byId('confirm-email-error')?.textContent).toBe('Confirm email is required');
    expect(byId('terms-error')?.textContent).toBe('You must accept the terms and conditions');
    expect(byId('phone-error')).toBeNull();
    TestBed.inject(HttpTestingController).expectNone('http://localhost:3000/reservations');
  });

  it('pays a valid form and keeps the values', async () => {
    const { byId, type, fixture, booking } = setup();
    type('first-name-input', 'Anna');
    type('last-name-input', 'Kowalska');
    type('email-input', 'anna@example.com');
    type('confirm-email-input', 'anna@example.com');
    (byId('terms-checkbox')!.querySelector('input') as HTMLInputElement).click();
    fixture.detectChanges();
    expect(booking.booking().form.lastName).toBe('Kowalska');
    expect(booking.booking().form.terms).toBe(true);

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    byId('pay-button')!.click();
    fixture.detectChanges();
    expect(byId('pay-button')?.textContent?.trim()).toBe('Processing…');
    expect((byId('pay-button') as HTMLButtonElement).disabled).toBe(true);
    const req = TestBed.inject(HttpTestingController).expectOne(
      'http://localhost:3000/reservations',
    );
    expect(req.request.body).toEqual({
      screeningId: 1,
      seats: ['R7C12', 'R15C1', 'R15C2'],
      customer: { firstName: 'Anna', lastName: 'Kowalska', email: 'anna@example.com', phone: '' },
      totalPrice: 121,
    });
    req.flush({ id: 1 });
    expect(navigate).toHaveBeenCalledWith('/confirmation');
    expect(booking.booking().paid).toBe(true);
    expect(booking.booking().email).toBe('anna@example.com');
  });

  it('re-enables the button and toasts when payment fails', () => {
    const { byId, type, fixture, toast } = setup();
    type('first-name-input', 'Anna');
    type('last-name-input', 'Kowalska');
    type('email-input', 'anna@example.com');
    type('confirm-email-input', 'anna@example.com');
    (byId('terms-checkbox')!.querySelector('input') as HTMLInputElement).click();
    byId('pay-button')!.click();
    TestBed.inject(HttpTestingController)
      .expectOne('http://localhost:3000/reservations')
      .flush('x', { status: 500, statusText: 'err' });
    fixture.detectChanges();
    expect(toast.show).toHaveBeenCalledWith('Payment failed. Please try again.');
    expect((byId('pay-button') as HTMLButtonElement).disabled).toBe(false);
  });
});
