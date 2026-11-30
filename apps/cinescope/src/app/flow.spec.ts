import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from './app.routes';
import { BookingService } from './core/booking.service';
import { fieldError } from './core/util';

const SCREENING = {
  id: 1,
  movieId: 1,
  date: '2026-09-15',
  time: '16:00',
  occupiedSeats: ['R3C7', 'R15C5', 'R15C6', 'R15C10'],
};
const MOVIE = { id: 1, title: 'The Silent Harbor', genre: 'Drama', runtimeMinutes: 128, format: 'PL subtitles' };

describe('booking flow', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(appRoutes), provideHttpClient(), provideHttpClientTesting(), provideNativeDateAdapter(), { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  const el = () => harness.routeNativeElement as HTMLElement;
  const q = (id: string) => el().querySelectorAll<HTMLElement>(`[data-testid="${id}"]`);
  const click = async (node: Element) => {
    (node as HTMLElement).click();
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  };
  const settle = async () => {
    await harness.fixture.whenStable();
    harness.detectChanges();
  };

  async function respond(path: string, body: object) {
    for (let i = 0; i < 100; i++) {
      const [req] = http.match('http://localhost:3000' + path);
      if (req) {
        req.flush(body);
        return;
      }
      await new Promise((r) => setTimeout(r, 5));
    }
    throw new Error('no request for ' + path);
  }

  async function openSeats() {
    const nav = harness.navigateByUrl('/screenings/1/seats');
    await respond('/screenings/1', SCREENING);
    await respond('/movies/1', MOVIE);
    await nav;
    await settle();
  }

  it('draws the auditorium, selects seats and enforces the limit', async () => {
    await openSeats();
    expect(q('seat-row').length).toBe(15);
    expect(q('seat').length + q('couch').length).toBe(308);
    expect(q('couch').length).toBe(12);
    expect(q('aisle').length).toBe(30);
    expect(q('row-label-left').length).toBe(15);
    expect(el().querySelector('[data-row="1"][data-testid="seat-row"]')!.nextElementSibling!.getAttribute('data-row')).toBe('2');
    expect(el().querySelector('[data-testid="seat"][data-row="1"]')!.getAttribute('data-column')).toBe('5');
    expect(q('seat-map-subtitle')[0].textContent).toBe('Show Date: Tuesday 15 Sep 16:00');
    expect(el().querySelectorAll('[data-testid="seat"][data-state="accessible"]').length).toBe(6);
    expect(el().querySelector('[data-testid="seat"][data-row="3"][data-column="7"]')!.getAttribute('data-state')).toBe('unavailable');
    expect(el().querySelector('[data-testid="couch"][data-column-start="5"]')!.getAttribute('data-state')).toBe('unavailable');
    expect(el().querySelector('[data-testid="couch"][data-column-start="9"]')!.getAttribute('data-state')).toBe('unavailable');
    expect(q('legend-item').length).toBe(4);

    const seat = (r: number, c: number) => el().querySelector(`[data-testid="seat"][data-row="${r}"][data-column="${c}"]`)!;
    await click(seat(7, 12));
    await click(seat(7, 11));
    await click(el().querySelector('[data-testid="couch"][data-column-start="1"]')!);
    expect(q('selected-seats-count')[0].textContent).toBe('Selected seats: 4');
    const lines = Array.from(q('selected-seats-row')).map((n) => n.textContent);
    expect(lines).toEqual(['Row 7: 11, 12', 'Row 15: 1-2']);
    expect(seat(7, 12).getAttribute('data-state')).toBe('selected');
    await click(seat(3, 7));
    expect(q('selected-seats-count')[0].textContent).toBe('Selected seats: 4');

    for (const c of [5, 6, 7, 8, 9, 10]) await click(seat(8, c));
    expect(q('selected-seats-count')[0].textContent).toBe('Selected seats: 10');
    await click(seat(8, 11));
    expect(q('selected-seats-count')[0].textContent).toBe('Selected seats: 10');
    expect(document.querySelector('[data-testid="toast"]')?.textContent).toContain('Maximum 10 seats per booking');
    await click(seat(8, 10));
    expect(q('selected-seats-count')[0].textContent).toBe('Selected seats: 9');

    await click(q('continue-button')[0]);
    expect(TestBed.inject(Router).url).toBe('/screenings/1/summary');
  });

  it('summary lists prices, removes items, then checkout validates and pays', async () => {
    await openSeats();
    const seat = (r: number, c: number) => el().querySelector(`[data-testid="seat"][data-row="${r}"][data-column="${c}"]`)!;
    await click(seat(7, 12));
    await click(seat(1, 10));
    await click(el().querySelector('[data-testid="couch"][data-column-start="1"]')!);
    await click(q('continue-button')[0]);

    const nav = harness.fixture.whenStable();
    await respond('/screenings/1', SCREENING);
    await respond('/movies/1', MOVIE);
    await nav;
    await settle();

    expect(Array.from(q('summary-item-price')).map((n) => n.textContent)).toEqual(['25.00 PLN', '32.00 PLN', '89.00 PLN']);
    expect(Array.from(q('summary-item-seat')).map((n) => n.textContent)).toEqual(['10', '12', 'Couch 1-2']);
    expect(q('summary-item-datetime')[0].textContent).toBe('2026-09-15 16:00');
    expect(q('summary-total')[0].textContent).toBe('Total: 146.00 PLN');
    await click(q('summary-item-remove-button')[0]);
    expect(q('summary-total')[0].textContent).toBe('Total: 121.00 PLN');

    await click(q('confirm-button')[0]);
    expect(TestBed.inject(Router).url).toBe('/screenings/1/checkout');
    expect(q('pay-button')[0].textContent!.trim()).toBe('Pay 121.00 PLN');
    expect(q('first-name-error').length).toBe(0);

    await click(q('pay-button')[0]);
    expect(q('first-name-error')[0].textContent).toBe('First name is required');
    expect(q('terms-error')[0].textContent).toBe('You must accept the terms and conditions');
    expect(document.querySelector('[data-testid="toast"]')?.textContent).toContain('The form contains errors');

    const type = async (id: string, value: string) => {
      const input = q(id)[0] as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      harness.detectChanges();
    };
    await type('first-name-input', 'Anna');
    await type('last-name-input', 'Kowalska');
    await type('email-input', 'anna@example.com');
    await type('confirm-email-input', 'anna@example.org');
    await settle();
    expect(q('confirm-email-error')[0].textContent).toBe('Email addresses do not match');
    await type('confirm-email-input', 'anna@example.com');
    await type('phone-input', '12345');
    await settle();
    expect(q('phone-error')[0].textContent).toBe('Phone number must be exactly 9 digits');
    await type('phone-input', '123456789');
    await click(q('terms-checkbox')[0].querySelector('input')!);
    expect(q('terms-error').length).toBe(0);
    expect(JSON.parse(sessionStorage.getItem('cinescope.booking')!).form.firstName).toBe('Anna');

    await click(q('pay-button')[0]);
    const req = http.expectOne('http://localhost:3000/reservations');
    expect(req.request.body).toEqual({
      screeningId: 1,
      seats: ['R7C12', 'R15C1', 'R15C2'],
      customer: { firstName: 'Anna', lastName: 'Kowalska', email: 'anna@example.com', phone: '123456789' },
      totalPrice: 121,
    });
    expect((q('pay-button')[0] as HTMLButtonElement).disabled).toBe(true);
    expect(q('pay-button')[0].textContent!.trim()).toBe('Processing…');
    req.flush('', { status: 500, statusText: 'err' });
    await settle();
    expect((q('pay-button')[0] as HTMLButtonElement).disabled).toBe(false);
    expect(document.querySelector('[data-testid="toast"]')?.textContent).toContain('Payment failed. Please try again.');

    await click(q('pay-button')[0]);
    http.expectOne('http://localhost:3000/reservations').flush({ id: 1 }, { status: 201, statusText: 'Created' });
    await settle();
    await new Promise((r) => setTimeout(r));
    await settle();
    expect(TestBed.inject(Router).url).toBe('/confirmation');
    expect(q('confirmation-message')[0].textContent).toBe('Your tickets will be sent shortly to anna@example.com');
    await click(q('confirmation-continue-button')[0]);
    expect(TestBed.inject(Router).url).toBe('/');
    expect(TestBed.inject(BookingService).booking()).toBeNull();
    http.match(() => true);
  });

  it('guards routes without a matching booking', async () => {
    await harness.navigateByUrl('/screenings/1/summary');
    expect(TestBed.inject(Router).url).toBe('/');
    http.match(() => true);
    await harness.navigateByUrl('/confirmation');
    expect(TestBed.inject(Router).url).toBe('/');
    http.match(() => true);
  });
});

describe('fieldError', () => {
  const form = { firstName: '', lastName: '', email: '', confirmEmail: '', phone: '', terms: false };
  it('validates emails', () => {
    for (const bad of ['not-an-email', 'a@b', 'a@.com', 'a b@c.de']) {
      expect(fieldError('email', { ...form, email: bad })).toBe('Enter a valid email address');
    }
    expect(fieldError('email', { ...form, email: 'anna@example.com' })).toBeNull();
  });
});
