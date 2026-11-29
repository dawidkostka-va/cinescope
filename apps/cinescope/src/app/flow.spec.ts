import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from './app.routes';
import { BookingService } from './booking.service';

const screening = { id: 1, movieId: 1, date: '2026-09-15', time: '16:00', occupiedSeats: ['R3C7', 'R15C5', 'R15C6'] };
const movie = { id: 1, title: 'The Silent Harbor', genre: 'Drama', runtimeMinutes: 128, format: 'PL subtitles' };

const tick = () => new Promise((resolve) => setTimeout(resolve, 30));

async function toastText(expected: string): Promise<string | undefined> {
  for (let i = 0; i < 40; i++) {
    const text = document.querySelector('[data-testid="toast"]')?.textContent ?? undefined;
    if (text === expected) {
      return text;
    }
    await tick();
  }
  return document.querySelector('[data-testid="toast"]')?.textContent ?? undefined;
}

describe('booking flow', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let router: Router;

  const q = (id: string) => (harness.fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const qa = (id: string) => Array.from((harness.fixture.nativeElement as HTMLElement).querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];
  const seat = (row: number, col: number) => q(`seat`)?.parentElement?.parentElement?.querySelector(`[data-testid="seat"][data-row="${row}"][data-column="${col}"]`) as HTMLElement;
  const couch = (start: number) => (harness.fixture.nativeElement as HTMLElement).querySelector(`[data-testid="couch"][data-column-start="${start}"]`) as HTMLElement;
  const type = async (id: string, value: string) => {
    const input = q(id) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await harness.fixture.whenStable();
    harness.detectChanges();
  };
  const click = async (el: HTMLElement) => {
    el.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
  };

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(appRoutes), provideHttpClient(), provideHttpClientTesting(), provideNativeDateAdapter()],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });

  async function openSeats() {
    const nav = harness.navigateByUrl('/screenings/1/seats');
    await tick();
    http.expectOne('http://localhost:3000/screenings/1').flush(screening);
    http.expectOne('http://localhost:3000/movies/1').flush(movie);
    await nav;
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  it('guards routes without a booking', async () => {
    await harness.navigateByUrl('/screenings/1/summary');
    expect(router.url).toBe('/');
    http.match(() => true).forEach((r) => r.flush([]));
    await harness.navigateByUrl('/confirmation');
    expect(router.url).toBe('/');
    http.match(() => true).forEach((r) => r.flush([]));
    await harness.navigateByUrl('/nonsense');
    expect(router.url).toBe('/');
    http.match(() => true).forEach((r) => r.flush([]));
  });

  it('runs seat map, summary, checkout and confirmation', async () => {
    await openSeats();
    expect(q('seat-map-subtitle')?.textContent).toBe('Show Date: Tuesday 15 Sep 16:00');
    expect(qa('seat').length + qa('couch').length).toBe(308);
    expect(qa('aisle').length).toBe(30);
    expect(seat(3, 7).dataset['state']).toBe('unavailable');
    expect(seat(1, 10).dataset['state']).toBe('accessible');
    expect(couch(5).dataset['state']).toBe('unavailable');
    expect(q('selected-seats-count')?.textContent).toBe('Selected seats: 0');

    await click(seat(3, 7));
    expect(q('selected-seats-count')?.textContent).toBe('Selected seats: 0');
    await click(seat(1, 10));
    expect(seat(1, 10).dataset['state']).toBe('selected');
    await click(couch(1));
    await click(seat(7, 12));
    await click(seat(7, 11));
    expect(qa('selected-seats-row').map((e) => e.textContent)).toEqual(['Row 1: 10', 'Row 7: 11, 12', 'Row 15: 1-2']);
    expect(q('selected-seats-count')?.textContent).toBe('Selected seats: 5');

    for (const c of [1, 2, 3, 4]) await click(seat(11, c));
    expect(q('selected-seats-count')?.textContent).toBe('Selected seats: 9');
    await click(couch(3));
    expect(q('selected-seats-count')?.textContent).toBe('Selected seats: 9');
    expect(await toastText('Maximum 10 seats per booking')).toBe('Maximum 10 seats per booking');
    await click(couch(1));
    expect(q('selected-seats-count')?.textContent).toBe('Selected seats: 7');

    await click(q('continue-button')!);
    expect(router.url).toBe('/screenings/1/summary');
    http.expectOne('http://localhost:3000/screenings/1').flush(screening);
    http.expectOne('http://localhost:3000/movies/1').flush(movie);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(qa('summary-item')).toHaveLength(7);
    expect(qa('summary-item-price').map((e) => e.textContent)).toEqual([
      '25.00 PLN', '32.00 PLN', '32.00 PLN', '39.00 PLN', '39.00 PLN', '39.00 PLN', '39.00 PLN',
    ]);
    expect(q('summary-total')?.textContent).toBe('Total: 245.00 PLN');
    expect(qa('summary-item-datetime')[0].textContent).toBe('2026-09-15 16:00');

    await click(q('confirm-button')!);
    expect(router.url).toBe('/screenings/1/checkout');
    expect(q('pay-button')?.textContent?.trim()).toBe('Pay 245.00 PLN');
    expect(q('first-name-error')).toBeNull();
    expect(qa('first-name-label')).toHaveLength(1);
    expect(q('first-name-label')?.textContent).toBe('First name *');
    expect(q('phone-label')?.textContent).toBe('Phone number');
    expect(q('terms-label')?.textContent).toBe('I accept the terms and conditions *');

    await click(q('pay-button')!);
    expect(await toastText('The form contains errors')).toBe('The form contains errors');
    expect(q('first-name-error')?.textContent?.trim()).toBe('First name is required');
    expect(q('confirm-email-error')?.textContent?.trim()).toBe('Confirm email is required');
    expect(q('terms-error')?.textContent?.trim()).toBe('You must accept the terms and conditions');
    expect(q('phone-error')).toBeNull();

    await type('first-name-input', 'A');
    expect(q('first-name-error')?.textContent?.trim()).toBe('First name must be at least 2 characters');
    await type('first-name-input', 'Anna');
    expect(q('first-name-error')).toBeNull();
    await type('last-name-input', 'Kowalska');
    await type('email-input', 'a@b');
    expect(q('email-error')?.textContent?.trim()).toBe('Enter a valid email address');
    await type('confirm-email-input', 'anna@example.com');
    expect(q('confirm-email-error')?.textContent?.trim()).toBe('Email addresses do not match');
    await type('email-input', 'anna@example.com');
    expect(q('confirm-email-error')).toBeNull();
    await type('phone-input', '12345');
    expect(q('phone-error')?.textContent?.trim()).toBe('Phone number must be exactly 9 digits');
    await type('phone-input', '123456789');
    const terms = q('terms-checkbox')!.querySelector('input') as HTMLInputElement;
    await click(terms);
    expect(q('terms-error')).toBeNull();

    expect(TestBed.inject(BookingService).booking()?.form.email).toBe('anna@example.com');

    await click(q('pay-button')!);
    expect((q('pay-button') as HTMLButtonElement).disabled).toBe(true);
    expect(q('pay-button')?.textContent?.trim()).toBe('Processing…');
    const req = http.expectOne('http://localhost:3000/reservations');
    expect(req.request.body.seats).toEqual(['R1C10', 'R7C11', 'R7C12', 'R11C1', 'R11C2', 'R11C3', 'R11C4']);
    expect(req.request.body.totalPrice).toBe(245);
    expect(req.request.body.customer).toEqual({ firstName: 'Anna', lastName: 'Kowalska', email: 'anna@example.com', phone: '123456789' });
    req.flush('boom', { status: 500, statusText: 'err' });
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect((q('pay-button') as HTMLButtonElement).disabled).toBe(false);
    expect(await toastText('Payment failed. Please try again.')).toBe('Payment failed. Please try again.');

    await click(q('pay-button')!);
    http.expectOne('http://localhost:3000/reservations').flush({ id: 1 });
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(router.url).toBe('/confirmation');
    expect(q('confirmation-message')?.textContent).toBe('Your tickets will be sent shortly to anna@example.com');

    await click(q('confirmation-continue-button')!);
    expect(router.url).toBe('/');
    expect(TestBed.inject(BookingService).booking()).toBeNull();
    http.match(() => true).forEach((r) => r.flush([]));
  });

  it('shows the movie list for a day', async () => {
    const nav = harness.navigateByUrl('/');
    await tick();
    expect(q('movies-loading')?.textContent).toBe('Loading…');
    http.expectOne('http://localhost:3000/movies').flush([movie, { ...movie, id: 2, title: 'Neon' }]);
    http.expectOne('http://localhost:3000/screenings').flush([
      { ...screening, id: 3, date: '2999-01-01', time: '18:00' },
      { ...screening, id: 2, date: '2999-01-01', time: '10:00' },
    ]);
    await nav;
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(q('movies-empty')?.textContent).toBe('No screenings on this day');
    expect(qa('day-button')).toHaveLength(5);
    expect(qa('day-button')[0].textContent?.trim()).toBe('Today');
    expect(qa('day-button')[0].dataset['selected']).toBe('true');

    await harness.navigateByUrl('/?date=2999-01-01');
    harness.detectChanges();
    expect(qa('movie-card')).toHaveLength(1);
    expect(qa('screening-button').map((e) => e.textContent?.trim())).toEqual(['10:00', '18:00']);
    expect(qa('day-button').every((b) => b.dataset['selected'] === 'false')).toBe(true);
    await click(qa('screening-button')[0]);
    expect(router.url).toBe('/screenings/2/seats');
    http.match(() => true).forEach((r) => r.flush({}, { status: 404, statusText: 'nf' }));
  });
});
