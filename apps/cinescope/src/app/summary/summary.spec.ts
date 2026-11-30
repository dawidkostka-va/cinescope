import { provideHttpClient, withFetch } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from '../app.routes';
import { API_BASE_URL } from '../core/api.service';
import { BookingService } from '../core/booking';
import { Movie, Screening } from '../core/models';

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

describe('Summary', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;
  let router: Router;
  let bookings: BookingService;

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
    bookings.clear();
  });

  afterEach(() => {
    bookings.clear();
    httpMock.verify();
  });

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }

  /** Opens the summary and answers the screening and movie requests it makes. */
  async function open(url: string): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    await settle();
    httpMock.expectOne(`${API_BASE_URL}/screenings/1`).flush(screening);
    httpMock.expectOne(`${API_BASE_URL}/movies/1`).flush(movie);
    await settle();
  }

  /** Answers the requests of the movie list that a redirect to `/` opens. */
  function flushMovieList(): void {
    httpMock.match(() => true).forEach((request) => request.flush([]));
  }

  function all(testId: string): HTMLElement[] {
    return Array.from(
      (harness.fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        `[data-testid="${testId}"]`,
      ),
    );
  }

  function el(testId: string): HTMLElement | null {
    return all(testId)[0] ?? null;
  }

  function click(testId: string, index = 0): void {
    all(testId)[index].click();
    harness.fixture.detectChanges();
  }

  function bookingWith(seats: string[], screeningId = 1): void {
    bookings.save({ screeningId, seats });
  }

  describe('route guard', () => {
    it.each([
      ['no booking', null],
      ['a booking for another screening', { screeningId: 2, seats: ['R7C12'] }],
      ['a booking without seats', { screeningId: 1, seats: [] }],
      ['a paid booking', { screeningId: 1, seats: ['R7C12'], paidEmail: 'anna@example.com' }],
    ])('redirects to / for %s', async (_label, booking) => {
      if (booking) {
        bookings.save(booking);
      }
      harness = await RouterTestingHarness.create('/screenings/1/summary');
      await settle();

      expect(router.url).toBe('/');
      flushMovieList();
    });

    it('redirects to / for the checkout route too', async () => {
      harness = await RouterTestingHarness.create('/screenings/1/checkout');
      await settle();

      expect(router.url).toBe('/');
      flushMovieList();
    });
  });

  it('lists the tickets with their details and the total', async () => {
    bookingWith(['R15C1', 'R15C2', 'R7C12', 'R1C10']);
    await open('/screenings/1/summary');

    expect(el('summary-title')?.textContent).toBe('Your tickets');
    const items = all('summary-item');
    expect(items.length).toBe(3);
    expect(
      items.map((item) => item.querySelector('[data-testid="summary-item-row"]')?.textContent),
    ).toEqual(['1', '7', '15']);
    expect(all('summary-item-seat').map((n) => n.textContent)).toEqual(['10', '12', 'Couch 1-2']);
    expect(all('summary-item-price').map((n) => n.textContent)).toEqual([
      '25.00 PLN',
      '32.00 PLN',
      '89.00 PLN',
    ]);
    expect(all('summary-item-title').every((n) => n.textContent === 'The Silent Harbor')).toBe(
      true,
    );
    expect(all('summary-item-datetime').every((n) => n.textContent === '2026-09-15 16:00')).toBe(
      true,
    );
    expect(el('summary-total')?.textContent).toBe('Total: 146.00 PLN');
  });

  it('removes an item and updates the total at once', async () => {
    bookingWith(['R7C12', 'R15C1', 'R15C2']);
    await open('/screenings/1/summary');

    click('summary-item-remove-button', 0);
    await settle();

    expect(all('summary-item').length).toBe(1);
    expect(el('summary-total')?.textContent).toBe('Total: 89.00 PLN');
    expect(bookings.current()?.seats).toEqual(['R15C1', 'R15C2']);
  });

  it('removing the last item opens the seat map', async () => {
    bookingWith(['R7C12']);
    await open('/screenings/1/summary');

    click('summary-item-remove-button');
    await settle();

    expect(router.url).toBe('/screenings/1/seats');
    flushSeatMap();
  });

  it('Back opens the seat map with the selection intact', async () => {
    bookingWith(['R7C12']);
    await open('/screenings/1/summary');

    click('back-button');
    await settle();

    expect(router.url).toBe('/screenings/1/seats');
    flushSeatMap();
    await settle();
    expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 1');
  });

  it('Confirm opens the checkout', async () => {
    bookingWith(['R7C12']);
    await open('/screenings/1/summary');

    click('confirm-button');
    await settle();

    expect(router.url).toBe('/screenings/1/checkout');
    flushMovieList();
  });

  it('redirects to / when the screening cannot be loaded', async () => {
    bookingWith(['R7C12']);
    harness = await RouterTestingHarness.create('/screenings/1/summary');
    httpMock
      .expectOne(`${API_BASE_URL}/screenings/1`)
      .flush({}, { status: 404, statusText: 'Not Found' });
    await settle();

    expect(router.url).toBe('/');
    flushMovieList();
  });

  it('shows the same booking after a reload', async () => {
    bookingWith(['R7C12', 'R1C10']);
    // A reload starts a new application; only sessionStorage carries over.
    TestBed.resetTestingModule();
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

    await open('/screenings/1/summary');

    expect(all('summary-item').length).toBe(2);
    expect(el('summary-total')?.textContent).toBe('Total: 57.00 PLN');
  });

  /** Answers the seat map's requests after a navigation to it. */
  function flushSeatMap(): void {
    httpMock.expectOne(`${API_BASE_URL}/screenings/1`).flush(screening);
    httpMock.expectOne(`${API_BASE_URL}/movies/1`).flush(movie);
  }
});
