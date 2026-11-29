/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from './app.routes';
import { BookingService } from './core/booking.service';
import { Movie, Screening } from './core/models';

const movies: Movie[] = [
  {
    id: 1,
    title: 'The Silent Harbor',
    genre: 'Drama',
    runtimeMinutes: 128,
    format: 'PL subtitles',
  },
  { id: 2, title: 'Neon Circuit', genre: 'Sci-Fi', runtimeMinutes: 142, format: 'PL dubbing' },
];
const screenings: Screening[] = [
  { id: 2, movieId: 1, date: '2026-09-15', time: '19:00', occupiedSeats: [] },
  {
    id: 1,
    movieId: 1,
    date: '2026-09-15',
    time: '16:00',
    occupiedSeats: ['R3C7', 'R15C5', 'R15C6', 'R1C10', 'R15C24'],
  },
  { id: 3, movieId: 2, date: '2026-09-16', time: '12:00', occupiedSeats: [] },
];

describe('booking flow', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let router: Router;

  const q = <T extends Element = HTMLElement>(testId: string) =>
    harness.routeNativeElement!.querySelector<T>(`[data-testid="${testId}"]`);
  const qa = (testId: string) =>
    Array.from(
      harness.routeNativeElement!.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`),
    );
  const text = (testId: string) => q(testId)?.textContent?.trim();
  const settle = async () => {
    for (let i = 0; i < 5; i++) {
      await harness.fixture.whenStable();
      harness.detectChanges();
    }
  };
  const flushScreening = async (id: number) => {
    await settle();
    const screening = screenings.find((s) => s.id === id)!;
    http.expectOne(`http://localhost:3000/screenings/${id}`).flush(screening);
    await settle();
    http
      .expectOne(`http://localhost:3000/movies/${screening.movieId}`)
      .flush(movies[screening.movieId - 1]);
    await settle();
  };
  const click = async (testId: string, index = 0) => {
    qa(testId)[index].click();
    await settle();
  };
  const seat = (row: number, column: number) =>
    qa('seat').find(
      (el) => el.dataset['row'] === `${row}` && el.dataset['column'] === `${column}`,
    )!;
  const couch = (start: number) =>
    qa('couch').find((el) => el.dataset['columnStart'] === `${start}`)!;
  const type = async (testId: string, value: string) => {
    const input = q<HTMLInputElement>(testId)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle();
  };
  const blur = async (testId: string) => {
    q(testId)!.dispatchEvent(new Event('blur'));
    await settle();
  };

  beforeEach(async () => {
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 8, 15, 10, 0));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNativeDateAdapter(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  async function openMovieList(url = '/') {
    await harness.navigateByUrl(url);
    await settle();
    http.expectOne('http://localhost:3000/movies').flush(movies);
    http.expectOne('http://localhost:3000/screenings').flush(screenings);
    await settle();
  }

  it('shows loading, then the movies of the selected day', async () => {
    await harness.navigateByUrl('/');
    await settle();
    expect(q('movies-loading')).toBeTruthy();
    expect(qa('movie-card').length).toBe(0);
    http.expectOne('http://localhost:3000/movies').flush(movies);
    http.expectOne('http://localhost:3000/screenings').flush(screenings);
    await settle();
    expect(q('movies-loading')).toBeNull();
    expect(qa('movie-card').length).toBe(1);
    expect(text('movie-title')).toBe('The Silent Harbor');
    expect(text('movie-runtime')).toBe('128 min');
    expect(text('movie-format')).toBe('PL subtitles');
    expect(qa('screening-button').map((b) => b.textContent!.trim())).toEqual(['16:00', '19:00']);
    expect(qa('day-button').map((b) => b.textContent!.trim())).toEqual([
      'Today',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ]);
    expect(qa('day-button').map((b) => b.dataset['selected'])).toEqual([
      'true',
      'false',
      'false',
      'false',
      'false',
    ]);
    expect(qa('day-button')[0].dataset['date']).toBe('2026-09-15');
  });

  it('selects a day through the URL and shows the empty state', async () => {
    await openMovieList('/?date=2026-09-16');
    expect(qa('movie-card').length).toBe(1);
    expect(text('movie-title')).toBe('Neon Circuit');
    expect(qa('day-button')[1].dataset['selected']).toBe('true');
    await click('day-button', 4);
    expect(router.url).toBe('/?date=2026-09-19');
    expect(q('movies-empty')?.textContent).toContain('No screenings on this day');
    expect(qa('movie-card').length).toBe(0);
  });

  it.each(['2026-09-14', 'nonsense', '2026-02-31'])(
    'falls back to today for date %s',
    async (date) => {
      await openMovieList(`/?date=${date}`);
      expect(qa('day-button')[0].dataset['selected']).toBe('true');
      expect(qa('movie-card').length).toBe(1);
    },
  );

  it('offers a retry when loading fails', async () => {
    await harness.navigateByUrl('/');
    await settle();
    http.expectOne('http://localhost:3000/movies').flush('x', { status: 500, statusText: 'err' });
    await settle();
    expect(q('movies-error')?.textContent).toContain('Failed to load movies');
    await click('movies-retry-button');
    expect(q('movies-loading')).toBeTruthy();
    http.expectOne('http://localhost:3000/movies').flush(movies);
    const open = http.match('http://localhost:3000/screenings').filter((r) => !r.cancelled);
    expect(open.length).toBe(1);
    open[0].flush(screenings);
    await settle();
    expect(qa('movie-card').length).toBe(1);
  });

  it('draws the auditorium', async () => {
    await openMovieList();
    await click('screening-button', 0);
    await flushScreening(1);
    expect(router.url).toBe('/screenings/1/seats');
    expect(text('seat-map-title')).toBe('Choose your seats');
    expect(text('seat-map-subtitle')).toBe('Show Date: Tuesday 15 Sep 16:00');
    expect(qa('seat-row').length).toBe(15);
    expect(qa('seat').length + qa('couch').length).toBe(308);
    expect(qa('seat').length).toBe(296);
    expect(qa('couch').length).toBe(12);
    expect(qa('aisle').length).toBe(30);
    expect(qa('row-label-left').length).toBe(15);
    expect(qa('row-label-right').length).toBe(15);
    const row1 = qa('seat-row')[0];
    expect(row1.dataset['row']).toBe('1');
    expect(row1.querySelectorAll('[data-testid="seat"]').length).toBe(20);
    expect(row1.querySelectorAll('[data-testid="aisle"]').length).toBe(2);
    expect(
      qa('seat')
        .filter((s) => s.dataset['row'] === '1')
        .map((s) => s.dataset['column'])[0],
    ).toBe('5');
    expect(qa('seat').filter((s) => s.dataset['row'] === '11').length).toBe(24);
    expect(qa('seat').filter((s) => s.dataset['state'] === 'accessible').length).toBe(5);
    expect(seat(1, 10).dataset['state']).toBe('unavailable');
    expect(seat(1, 11).dataset['state']).toBe('accessible');
    expect(seat(3, 7).dataset['state']).toBe('unavailable');
    expect(seat(2, 7).dataset['state']).toBe('available');
    expect(couch(5).dataset['state']).toBe('unavailable');
    expect(couch(23).dataset['state']).toBe('unavailable');
    expect(couch(1).dataset['state']).toBe('available');
    expect(couch(1).textContent!.trim()).toBe('1-2');
    expect(seat(2, 7).textContent!.trim()).toBe('7');
    expect(qa('legend-item').map((i) => i.textContent!.trim())).toEqual([
      'Available',
      'Selected',
      'Unavailable',
      'Accessible',
    ]);
    expect(getComputedStyle(seat(2, 7)).backgroundColor).toBe('rgb(46, 125, 50)');
    expect(getComputedStyle(seat(3, 7)).backgroundColor).toBe('rgb(198, 40, 40)');
    expect(getComputedStyle(seat(1, 11)).backgroundColor).toBe('rgb(21, 101, 192)');
  });

  it('selects seats, enforces the limit and completes the booking', async () => {
    await openMovieList();
    await click('screening-button', 0);
    await flushScreening(1);

    await click('continue-button');
    expect(router.url).toBe('/screenings/1/seats');

    seat(7, 12).click();
    seat(7, 11).click();
    couch(1).click();
    seat(3, 7).click();
    await settle();
    expect(seat(7, 12).dataset['state']).toBe('selected');
    expect(text('selected-seats-count')).toBe('Selected seats: 4');
    expect(qa('selected-seats-row').map((r) => r.textContent)).toEqual([
      'Row 7: 11, 12',
      'Row 15: 1-2',
    ]);
    expect(getComputedStyle(seat(7, 12)).backgroundColor).toBe('rgb(249, 168, 37)');

    seat(7, 12).click();
    await settle();
    expect(seat(7, 12).dataset['state']).toBe('available');
    seat(7, 12).click();
    seat(2, 5).click();
    seat(2, 6).click();
    seat(2, 7).click();
    seat(2, 8).click();
    await settle();
    expect(text('selected-seats-count')).toBe('Selected seats: 8');
    couch(3).click();
    await settle();
    expect(text('selected-seats-count')).toBe('Selected seats: 10');
    seat(2, 9).click();
    await settle();
    expect(text('selected-seats-count')).toBe('Selected seats: 10');
    expect(document.body.querySelector('[data-testid="toast"]')?.textContent).toContain(
      'Maximum 10 seats per booking',
    );
    expect(document.body.querySelectorAll('[data-testid="toast"]').length).toBe(1);
    couch(3).click();
    seat(2, 8).click();
    seat(2, 7).click();
    seat(2, 6).click();
    seat(2, 5).click();
    await settle();
    expect(text('selected-seats-count')).toBe('Selected seats: 4');

    await click('continue-button');
    expect(router.url).toBe('/screenings/1/summary');
    await flushScreening(1);

    expect(text('summary-title')).toBe('Your tickets');
    expect(qa('summary-item').length).toBe(3);
    expect(qa('summary-item-seat').map((e) => e.textContent)).toEqual(['11', '12', 'Couch 1-2']);
    expect(qa('summary-item-price').map((e) => e.textContent)).toEqual([
      '32.00 PLN',
      '32.00 PLN',
      '89.00 PLN',
    ]);
    expect(qa('summary-item-datetime')[0].textContent).toBe('2026-09-15 16:00');
    expect(qa('summary-item-title')[0].textContent).toBe('The Silent Harbor');
    expect(text('summary-total')).toBe('Total: 153.00 PLN');

    await click('summary-item-remove-button', 0);
    expect(text('summary-total')).toBe('Total: 121.00 PLN');
    await click('back-button');
    expect(router.url).toBe('/screenings/1/seats');
    await flushScreening(1);
    expect(text('selected-seats-count')).toBe('Selected seats: 3');

    await click('continue-button');
    await flushScreening(1);
    await click('confirm-button');
    expect(router.url).toBe('/screenings/1/checkout');

    expect(text('checkout-title')).toBe('Your details');
    expect(text('first-name-label')).toBe('First name *');
    expect(text('confirm-email-label')).toBe('Confirm email *');
    expect(text('phone-label')).toBe('Phone number');
    expect(text('terms-label')).toBe('I accept the terms and conditions *');
    expect(text('pay-button')).toBe('Pay 121.00 PLN');
    expect(q('first-name-error')).toBeNull();

    await click('pay-button');
    expect(router.url).toBe('/screenings/1/checkout');
    expect(text('first-name-error')).toBe('First name is required');
    expect(text('last-name-error')).toBe('Last name is required');
    expect(text('email-error')).toBe('Email is required');
    expect(text('confirm-email-error')).toBe('Confirm email is required');
    expect(q('phone-error')).toBeNull();
    expect(text('terms-error')).toBe('You must accept the terms and conditions');
    expect(document.body.querySelector('[data-testid="toast"]')?.textContent).toContain(
      'The form contains errors',
    );
    http.expectNone('http://localhost:3000/reservations');

    await type('first-name-input', 'A');
    await blur('first-name-input');
    expect(text('first-name-error')).toBe('First name must be at least 2 characters');
    await type('first-name-input', 'Anna');
    expect(q('first-name-error')).toBeNull();
    await type('last-name-input', 'Kowalska');
    await type('email-input', 'anna@example.com');
    await type('confirm-email-input', 'anna@example.com');
    expect(q('confirm-email-error')).toBeNull();
    await type('email-input', 'anna@example.co');
    expect(text('confirm-email-error')).toBe('Email addresses do not match');
    await type('email-input', 'a@.com');
    expect(text('email-error')).toBe('Enter a valid email address');
    await type('email-input', 'anna@example.com');
    expect(q('email-error')).toBeNull();
    expect(q('confirm-email-error')).toBeNull();
    await type('phone-input', '12345678');
    await blur('phone-input');
    expect(text('phone-error')).toBe('Phone number must be exactly 9 digits');
    await type('phone-input', '123456789');
    expect(q('phone-error')).toBeNull();
    q('terms-checkbox')!.querySelector('input')!.click();
    await settle();
    expect(q('terms-error')).toBeNull();

    await click('checkout-back-button');
    expect(router.url).toBe('/screenings/1/summary');
    await flushScreening(1);
    await click('confirm-button');
    expect(q<HTMLInputElement>('first-name-input')!.value).toBe('Anna');
    expect(q<HTMLInputElement>('phone-input')!.value).toBe('123456789');
    expect(q('first-name-error')).toBeNull();

    await click('pay-button');
    const post = http.expectOne('http://localhost:3000/reservations');
    expect(post.request.body).toEqual({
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
    expect(text('pay-button')).toBe('Processing…');
    expect(q<HTMLButtonElement>('pay-button')!.disabled).toBe(true);
    post.flush('x', { status: 500, statusText: 'err' });
    await settle();
    expect(text('pay-button')).toBe('Pay 121.00 PLN');
    expect(q<HTMLButtonElement>('pay-button')!.disabled).toBe(false);
    expect(document.body.querySelector('[data-testid="toast"]')?.textContent).toContain(
      'Payment failed. Please try again.',
    );
    expect(router.url).toBe('/screenings/1/checkout');

    await click('pay-button');
    http.expectOne('http://localhost:3000/reservations').flush({ id: 1 });
    await settle();
    expect(router.url).toBe('/confirmation');
    expect(text('confirmation-heading')).toBe('Payment successful');
    expect(text('confirmation-message')).toBe(
      'Your tickets will be sent shortly to anna@example.com',
    );

    await harness.navigateByUrl('/screenings/1/checkout');
    expect(router.url).toBe('/');
    await harness.navigateByUrl('/confirmation');
    expect(router.url).toBe('/confirmation');
    http.match(() => true);

    await click('confirmation-continue-button');
    expect(router.url).toBe('/');
    expect(TestBed.inject(BookingService).booking()).toBeNull();
    http.match(() => true);
  });

  it('uses the datepicker for other days', async () => {
    await openMovieList();
    const pick = async (value: string) => {
      const input = q<HTMLInputElement>('date-picker')!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('change'));
      await settle();
      return input;
    };
    let input = await pick('9/20/2026');
    expect(router.url).toBe('/?date=2026-09-20');
    expect(qa('day-button').every((b) => b.dataset['selected'] === 'false')).toBe(true);
    expect(input.value).toBe('9/20/2026');
    expect(qa('movie-card').length).toBe(0);
    input = await pick('9/14/2026');
    expect(router.url).toBe('/?date=2026-09-20');
    input = await pick('9/16/2026');
    expect(router.url).toBe('/?date=2026-09-16');
    expect(qa('day-button')[1].dataset['selected']).toBe('true');
    expect(input.value).toBe('');
    expect(text('movie-title')).toBe('Neon Circuit');
  });

  it('starts a new booking for another screening or after payment', async () => {
    await openMovieList();
    await click('screening-button', 0);
    await flushScreening(1);
    seat(7, 12).click();
    await settle();
    expect(JSON.parse(sessionStorage.getItem('cinescope.booking')!).seats).toEqual(['R7C12']);

    await openMovieList();
    await click('screening-button', 1);
    await flushScreening(2);
    expect(text('selected-seats-count')).toBe('Selected seats: 0');
    expect(TestBed.inject(BookingService).booking()?.screeningId).toBe(2);

    seat(7, 12).click();
    await settle();
    TestBed.inject(BookingService).markPaid('a@b.pl');
    await openMovieList();
    await click('screening-button', 0);
    await flushScreening(1);
    expect(text('selected-seats-count')).toBe('Selected seats: 0');
    expect(TestBed.inject(BookingService).booking()?.paid).toBe(false);
    expect(TestBed.inject(BookingService).booking()?.screeningId).toBe(1);
  });

  it('redirects to the movie list without a matching booking', async () => {
    for (const url of [
      '/screenings/1/summary',
      '/screenings/1/checkout',
      '/confirmation',
      '/nowhere',
    ]) {
      await harness.navigateByUrl(url);
      expect(router.url).toBe('/');
      http.match(() => true);
    }
  });

  it('redirects to the movie list when the screening is missing', async () => {
    await harness.navigateByUrl('/screenings/99/seats');
    await settle();
    http
      .expectOne('http://localhost:3000/screenings/99')
      .flush('x', { status: 404, statusText: 'Not Found' });
    await settle();
    expect(router.url).toBe('/');
    http.match(() => true);
  });
});
