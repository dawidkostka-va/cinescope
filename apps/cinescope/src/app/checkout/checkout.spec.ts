import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { BookingService } from '../core/booking.service';
import { CheckoutComponent } from './checkout';

describe('CheckoutComponent', () => {
  function setup() {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map([['id', '1']]) } } },
      ],
    });
    const booking = TestBed.inject(BookingService);
    booking.start(1);
    booking.toggle(['R7C12']);
    booking.toggle(['R15C1', 'R15C2']);
    const fixture = TestBed.createComponent(CheckoutComponent);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, booking };
  }

  const q = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);

  function type(el: HTMLElement, id: string, value: string) {
    const input = q(el, id) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('shows messages only after leaving a field and on invalid pay', () => {
    const { fixture, el } = setup();
    expect(q(el, 'pay-button')!.textContent!.trim()).toBe('Pay 121.00 PLN');
    expect(q(el, 'first-name-error')).toBeNull();
    (q(el, 'first-name-input') as HTMLInputElement).dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(q(el, 'first-name-error')!.textContent).toBe('First name is required');
    type(el, 'first-name-input', 'A');
    fixture.detectChanges();
    expect(q(el, 'first-name-error')!.textContent).toBe('First name must be at least 2 characters');

    q(el, 'pay-button')!.click();
    fixture.detectChanges();
    expect(q(el, 'email-error')!.textContent).toBe('Email is required');
    expect(q(el, 'confirm-email-error')!.textContent).toBe('Confirm email is required');
    expect(q(el, 'phone-error')).toBeNull();
    expect(q(el, 'terms-error')!.textContent).toBe('You must accept the terms and conditions');
  });

  it('pays with a valid form and keeps values', () => {
    const { fixture, el, booking } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    type(el, 'first-name-input', 'Anna');
    type(el, 'last-name-input', 'Kowalska');
    type(el, 'email-input', 'anna@example.com');
    type(el, 'confirm-email-input', 'anna@example.com');
    type(el, 'phone-input', '123456789');
    (q(el, 'terms-checkbox')!.querySelector('input') as HTMLInputElement).click();
    fixture.detectChanges();
    expect(booking.state().form.email).toBe('anna@example.com');
    q(el, 'pay-button')!.click();
    fixture.detectChanges();
    expect(q(el, 'pay-button')!.textContent!.trim()).toBe('Processing…');
    const req = TestBed.inject(HttpTestingController).expectOne('http://localhost:3000/reservations');
    expect(req.request.body).toEqual({
      screeningId: 1,
      seats: ['R7C12', 'R15C1', 'R15C2'],
      customer: { firstName: 'Anna', lastName: 'Kowalska', email: 'anna@example.com', phone: '123456789' },
      totalPrice: 121,
    });
    req.flush({ id: 1 });
    expect(booking.state().paid).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/confirmation');
  });
});
