import { provideHttpClient, withFetch } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from '../app.routes';
import { API_BASE_URL } from '../core/api.service';
import { Booking, BookingService } from '../core/booking';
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

const paid: Booking = {
  screeningId: 1,
  seats: ['R7C12'],
  paidEmail: 'anna.kowalska@example.com',
};

describe('Confirmation', () => {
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

  /** Navigates and drops the requests the movie list sends when it is opened. */
  async function goTo(url: string): Promise<void> {
    await harness.navigateByUrl(url);
    await settle();
    httpMock.match(() => true);
  }

  function el(testId: string): HTMLElement | null {
    return (harness.fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${testId}"]`,
    );
  }

  it('shows the heading and the email of the paid booking', async () => {
    bookings.save(paid);
    harness = await RouterTestingHarness.create('/confirmation');
    await settle();

    expect(router.url).toBe('/confirmation');
    expect(el('confirmation-heading')?.textContent).toBe('Payment successful');
    expect(el('confirmation-message')?.textContent).toBe(
      'Your tickets will be sent shortly to anna.kowalska@example.com',
    );
  });

  it('redirects to / without a paid booking', async () => {
    harness = await RouterTestingHarness.create();
    await goTo('/confirmation');
    expect(router.url).toBe('/');

    bookings.save({ screeningId: 1, seats: ['R7C12'] });
    await goTo('/confirmation');
    expect(router.url).toBe('/');
  });

  it('redirects summary and checkout to / without a matching booking in progress', async () => {
    harness = await RouterTestingHarness.create();

    bookings.save({ screeningId: 2, seats: ['R7C12'] });
    await goTo('/screenings/1/summary');
    expect(router.url).toBe('/');

    bookings.save({ screeningId: 1, seats: [] });
    await goTo('/screenings/1/checkout');
    expect(router.url).toBe('/');

    bookings.save(paid);
    await goTo('/screenings/1/checkout');
    expect(router.url).toBe('/');
  });

  it('clears the booking and opens / on Continue', async () => {
    bookings.save(paid);
    harness = await RouterTestingHarness.create('/confirmation');
    await settle();

    el('confirmation-continue-button')?.click();
    await settle();
    httpMock.match(() => true);

    expect(bookings.current()).toBeNull();
    expect(router.url).toBe('/');
  });

  it('starts the seat map of the same screening empty after Continue', async () => {
    bookings.save(paid);
    harness = await RouterTestingHarness.create('/confirmation');
    await settle();
    el('confirmation-continue-button')?.click();
    await settle();
    httpMock.match(() => true);

    await harness.navigateByUrl('/screenings/1/seats');
    httpMock.expectOne(`${API_BASE_URL}/screenings/1`).flush(screening);
    httpMock.expectOne(`${API_BASE_URL}/movies/1`).flush(movie);
    await settle();

    expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 0');
    expect(el('selected-seats-row')).toBeNull();
    expect(bookings.current()).toEqual({ screeningId: 1, seats: [] });
  });
});
