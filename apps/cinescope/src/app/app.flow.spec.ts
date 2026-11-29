import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from './app.routes';
import { Movie, Screening } from './core/models';

const MOVIES: Movie[] = [
  { id: 1, title: 'The Silent Harbor', genre: 'Drama', runtimeMinutes: 128, format: 'PL subtitles' },
  { id: 2, title: 'Neon Circuit', genre: 'Sci-Fi', runtimeMinutes: 142, format: 'PL dubbing' },
];
const SCREENINGS: Screening[] = [
  { id: 2, movieId: 1, date: '2026-09-15', time: '19:00', occupiedSeats: [] },
  {
    id: 1,
    movieId: 1,
    date: '2026-09-15',
    time: '16:00',
    occupiedSeats: ['R3C7', 'R1C12', 'R15C5', 'R15C6', 'R15C8'],
  },
  { id: 3, movieId: 2, date: '2026-09-16', time: '18:00', occupiedSeats: [] },
];

describe('booking flow', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let root: HTMLElement;

  const q = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const qa = (id: string) => Array.from(root.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
  const text = (id: string) => q(id)?.textContent?.trim();
  const settle = async () => {
    await harness.fixture.whenStable();
    harness.detectChanges();
  };
  const click = async (el: HTMLElement | null) => {
    expect(el).toBeTruthy();
    el!.click();
    await settle();
  };
  const seat = (row: number, column: number) =>
    root.querySelector<HTMLElement>(`[data-testid="seat"][data-row="${row}"][data-column="${column}"]`)!;
  const couch = (row: number, start: number) =>
    root.querySelector<HTMLElement>(`[data-testid="couch"][data-row="${row}"][data-column-start="${start}"]`)!;
  const type = async (id: string, value: string) => {
    const input = q(id) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle();
  };
  const blur = async (id: string) => {
    q(id)!.dispatchEvent(new Event('blur'));
    await settle();
  };
  const flush = async (url: string, body: object | undefined) => {
    http.expectOne(url).flush(body ?? null);
    await settle();
  };
  const loadList = async (url = '/?date=2026-09-15') => {
    const nav = harness.navigateByUrl(url);
    await settle();
    await flush('http://localhost:3000/movies', MOVIES);
    await flush('http://localhost:3000/screenings', SCREENINGS);
    await nav;
    await settle();
  };
  const serveSummary = async () => {
    await flush('http://localhost:3000/screenings/1', SCREENINGS[1]);
    await flush('http://localhost:3000/movies/1', MOVIES[0]);
  };
  const openSeats = async (id = 1) => {
    const nav = harness.navigateByUrl(`/screenings/${id}/seats`);
    await settle();
    await flush(`http://localhost:3000/screenings/${id}`, SCREENINGS.find((s) => s.id === id));
    await nav;
    await settle();
  };

  beforeEach(async () => {
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 8, 15, 12, 0));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    root = harness.routeNativeElement as HTMLElement;
    root = harness.fixture.nativeElement;
  });

  afterEach(() => vi.useRealTimers());

  it('shows the movie list for the selected day', async () => {
    await loadList('/');
    expect(qa('day-button').map((b) => b.textContent?.trim())).toEqual([
      'Today',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ]);
    expect(qa('day-button').map((b) => b.dataset['selected'])).toEqual(['true', 'false', 'false', 'false', 'false']);
    expect(qa('movie-card')).toHaveLength(1);
    expect(text('movie-runtime')).toBe('128 min');
    expect(qa('screening-button').map((b) => b.textContent?.trim())).toEqual(['16:00', '19:00']);

    await click(qa('day-button')[1]);
    expect(TestBed.inject(Router).url).toBe('/?date=2026-09-16');
    expect(text('movie-title')).toBe('Neon Circuit');
    expect(qa('day-button')[1].dataset['selected']).toBe('true');

    await harness.navigateByUrl('/?date=2026-09-20');
    await settle();
    expect(q('movies-empty')?.textContent).toContain('No screenings on this day');
    expect(qa('movie-card')).toHaveLength(0);
    expect(qa('day-button').every((b) => b.dataset['selected'] === 'false')).toBe(true);
    expect((q('date-picker') as HTMLInputElement).value).not.toBe('');

    await harness.navigateByUrl('/?date=2026-09-01');
    await settle();
    expect(qa('day-button')[0].dataset['selected']).toBe('true');
  });

  it('shows loading and error states with retry', async () => {
    const nav = harness.navigateByUrl('/');
    await settle();
    expect(q('movies-loading')?.textContent).toBe('Loading…');
    http.expectOne('http://localhost:3000/movies').flush('x', { status: 500, statusText: 'err' });
    http.match('http://localhost:3000/screenings');
    await nav;
    await settle();
    expect(q('movies-error')?.textContent).toContain('Failed to load movies');
    await click(q('movies-retry-button'));
    expect(q('movies-loading')).toBeTruthy();
    await flush('http://localhost:3000/movies', MOVIES);
    await flush('http://localhost:3000/screenings', SCREENINGS);
    expect(qa('movie-card')).toHaveLength(1);
  });

  it('draws the auditorium', async () => {
    await loadList();
    await click(qa('screening-button')[0]);
    await flush('http://localhost:3000/screenings/1', SCREENINGS[1]);
    expect(TestBed.inject(Router).url).toBe('/screenings/1/seats');
    expect(text('seat-map-subtitle')).toBe('Show Date: Tuesday 15 Sep 16:00');
    expect(qa('seat-row')).toHaveLength(15);
    expect(qa('seat')).toHaveLength(296);
    expect(qa('couch')).toHaveLength(12);
    expect(qa('aisle')).toHaveLength(30);
    expect(qa('row-label-left').map((e) => e.textContent)).toHaveLength(15);
    const row1 = qa('seat').filter((s) => s.dataset['row'] === '1').map((s) => Number(s.dataset['column']));
    expect(row1[0]).toBe(5);
    expect(row1).toHaveLength(20);
    expect(qa('seat').filter((s) => s.dataset['row'] === '11')).toHaveLength(24);
    expect(seat(1, 10).dataset['state']).toBe('accessible');
    expect(seat(1, 12).dataset['state']).toBe('unavailable');
    expect(seat(3, 7).dataset['state']).toBe('unavailable');
    expect(couch(15, 5).dataset['state']).toBe('unavailable');
    expect(couch(15, 7).dataset['state']).toBe('unavailable');
    expect(couch(15, 9).dataset['state']).toBe('available');
    expect(seat(2, 5).style.backgroundColor).toBe('rgb(46, 125, 50)');
    expect(seat(2, 5).textContent).toBe('5');
    expect(couch(15, 1).textContent).toBe('1-2');
    expect(qa('legend-item').map((e) => e.textContent?.trim())).toEqual([
      'Available',
      'Selected',
      'Unavailable',
      'Accessible',
    ]);
    for (const row of qa('seat-row')) {
      expect(row.querySelectorAll('[data-testid="aisle"]')).toHaveLength(2);
    }
  });

  it('selects seats, caps at 10 and runs through to confirmation', async () => {
    await openSeats();
    await click(seat(7, 12));
    await click(seat(7, 11));
    await click(couch(15, 1));
    expect(seat(7, 12).dataset['state']).toBe('selected');
    expect(text('selected-seats-count')).toBe('Selected seats: 4');
    expect(qa('selected-seats-row').map((e) => e.textContent)).toEqual(['Row 7: 11, 12', 'Row 15: 1-2']);

    await click(seat(3, 7));
    expect(text('selected-seats-count')).toBe('Selected seats: 4');

    for (const c of [5, 6, 7, 8, 9, 10]) {
      await click(seat(5, c));
    }
    expect(text('selected-seats-count')).toBe('Selected seats: 10');
    await click(seat(5, 11));
    expect(text('selected-seats-count')).toBe('Selected seats: 10');
    expect(document.querySelector('[data-testid="toast"]')?.textContent).toContain('Maximum 10 seats per booking');
    await click(couch(15, 3));
    expect(couch(15, 3).dataset['state']).toBe('available');
    await click(seat(5, 10));
    await click(seat(5, 9));
    await click(seat(5, 8));
    await click(seat(5, 7));
    await click(seat(5, 6));
    expect(text('selected-seats-count')).toBe('Selected seats: 5');
    await click(seat(5, 5));
    expect(qa('selected-seats-row').map((e) => e.textContent)).toEqual(['Row 7: 11, 12', 'Row 15: 1-2']);

    // reload keeps the booking
    await harness.navigateByUrl('/');
    await openSeats();
    expect(text('selected-seats-count')).toBe('Selected seats: 4');

    await click(q('continue-button'));
    await serveSummary();
    expect(TestBed.inject(Router).url).toBe('/screenings/1/summary');
    expect(text('summary-title')).toBe('Your tickets');
    expect(qa('summary-item')).toHaveLength(3);
    expect(qa('summary-item-seat').map((e) => e.textContent)).toEqual(['11', '12', 'Couch 1-2']);
    expect(qa('summary-item-price').map((e) => e.textContent)).toEqual(['32.00 PLN', '32.00 PLN', '89.00 PLN']);
    expect(qa('summary-item-datetime')[0].textContent).toBe('2026-09-15 16:00');
    expect(text('summary-total')).toBe('Total: 153.00 PLN');
    await click(qa('summary-item-remove-button')[0]);
    expect(text('summary-total')).toBe('Total: 121.00 PLN');

    await click(q('confirm-button'));
    expect(TestBed.inject(Router).url).toBe('/screenings/1/checkout');
    expect(text('pay-button')).toBe('Pay 121.00 PLN');
    expect(text('first-name-label')).toBe('First name *');
    expect(text('phone-label')).toBe('Phone number');
    expect(q('first-name-error')).toBeNull();

    await click(q('pay-button'));
    expect(document.querySelector('[data-testid="toast"]')?.textContent).toContain('The form contains errors');
    expect(text('first-name-error')).toBe('First name is required');
    expect(text('confirm-email-error')).toBe('Confirm email is required');
    expect(text('terms-error')).toBe('You must accept the terms and conditions');
    expect(q('phone-error')).toBeNull();
    http.expectNone('http://localhost:3000/reservations');

    await type('first-name-input', 'A');
    expect(text('first-name-error')).toBe('First name must be at least 2 characters');
    await type('first-name-input', 'Anna');
    expect(q('first-name-error')).toBeNull();
    await type('last-name-input', 'Kowalska');
    await type('email-input', 'a@.com');
    expect(text('email-error')).toBe('Enter a valid email address');
    await type('email-input', 'anna@example.com');
    await type('confirm-email-input', 'anna@example.co');
    await blur('confirm-email-input');
    expect(text('confirm-email-error')).toBe('Email addresses do not match');
    await type('email-input', 'anna@example.co');
    expect(q('confirm-email-error')).toBeNull();
    await type('email-input', 'anna@example.com');
    expect(text('confirm-email-error')).toBe('Email addresses do not match');
    await type('confirm-email-input', 'anna@example.com');
    await type('phone-input', '12345678');
    await blur('phone-input');
    expect(text('phone-error')).toBe('Phone number must be exactly 9 digits');
    await type('phone-input', '123456789');
    await click(q('terms-checkbox')!.querySelector('input'));
    expect(q('terms-error')).toBeNull();

    // values survive going back and forth
    await click(q('checkout-back-button'));
    await serveSummary();
    expect(TestBed.inject(Router).url).toBe('/screenings/1/summary');
    await click(q('confirm-button'));
    expect((q('first-name-input') as HTMLInputElement).value).toBe('Anna');
    expect((q('confirm-email-input') as HTMLInputElement).value).toBe('anna@example.com');
    expect((q('terms-checkbox')!.querySelector('input') as HTMLInputElement).checked).toBe(true);
    expect(q('first-name-error')).toBeNull();

    await click(q('pay-button'));
    const req = http.expectOne('http://localhost:3000/reservations');
    expect(req.request.body).toEqual({
      screeningId: 1,
      seats: ['R7C12', 'R15C1', 'R15C2'],
      customer: { firstName: 'Anna', lastName: 'Kowalska', email: 'anna@example.com', phone: '123456789' },
      totalPrice: 121,
    });
    expect(text('pay-button')).toBe('Processing…');
    expect((q('pay-button') as HTMLButtonElement).disabled).toBe(true);
    req.flush('boom', { status: 500, statusText: 'err' });
    await settle();
    expect((q('pay-button') as HTMLButtonElement).disabled).toBe(false);
    expect(document.querySelector('[data-testid="toast"]')?.textContent).toContain('Payment failed. Please try again.');
    expect(TestBed.inject(Router).url).toBe('/screenings/1/checkout');

    await click(q('pay-button'));
    http.expectOne('http://localhost:3000/reservations').flush({ id: 9 });
    await settle();
    expect(TestBed.inject(Router).url).toBe('/confirmation');
    expect(text('confirmation-heading')).toBe('Payment successful');
    expect(text('confirmation-message')).toBe('Your tickets will be sent shortly to anna@example.com');

    await harness.navigateByUrl('/screenings/1/checkout');
    expect(TestBed.inject(Router).url).toBe('/');
    http.match(() => true);
    await harness.navigateByUrl('/confirmation');
    await click(q('confirmation-continue-button'));
    expect(sessionStorage.getItem('cinescope.booking')).toBeNull();
    http.match(() => true);
    await harness.navigateByUrl('/confirmation');
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('redirects without a booking and for unknown screenings', async () => {
    await harness.navigateByUrl('/screenings/1/summary');
    expect(TestBed.inject(Router).url).toBe('/');
    http.match(() => true);
    await harness.navigateByUrl('/nonsense');
    expect(TestBed.inject(Router).url).toBe('/');
    http.match(() => true);

    const nav = harness.navigateByUrl('/screenings/99/seats');
    await settle();
    http.expectOne('http://localhost:3000/screenings/99').flush('', { status: 404, statusText: 'Not Found' });
    await nav;
    await settle();
    expect(TestBed.inject(Router).url).toBe('/');
  });
});
