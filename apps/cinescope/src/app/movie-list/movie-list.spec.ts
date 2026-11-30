import { provideHttpClient, withFetch } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerInput } from '@angular/material/datepicker';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from '../app.routes';
import { API_BASE_URL } from '../core/api.service';
import { toIsoDate } from '../core/dates';
import { Movie, Screening } from '../core/models';

const movies: Movie[] = [
  {
    id: 1,
    title: 'The Silent Harbor',
    genre: 'Drama',
    runtimeMinutes: 128,
    format: 'PL subtitles',
  },
  { id: 2, title: 'Neon Circuit', genre: 'Sci-Fi', runtimeMinutes: 142, format: 'PL subtitles' },
  { id: 3, title: 'Paws & Claws', genre: 'Animation', runtimeMinutes: 96, format: 'PL dubbing' },
];

function screeningsFor(date: string): Screening[] {
  return [
    { id: 10, movieId: 1, date, time: '19:30', occupiedSeats: [] },
    { id: 11, movieId: 1, date, time: '16:00', occupiedSeats: [] },
    { id: 12, movieId: 3, date, time: '10:30', occupiedSeats: [] },
  ];
}

function daysFromToday(offset: number): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
}

describe('MovieList', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;
  let router: Router;

  const today = toIsoDate(daysFromToday(0));
  const tomorrow = toIsoDate(daysFromToday(1));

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
  });

  afterEach(() => httpMock.verify());

  async function open(url: string): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    await settle();
  }

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }

  function el(testId: string): HTMLElement | null {
    return (harness.fixture.nativeElement as HTMLElement).querySelector(
      `[data-testid="${testId}"]`,
    );
  }

  function all(testId: string): HTMLElement[] {
    return Array.from(
      (harness.fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        `[data-testid="${testId}"]`,
      ),
    );
  }

  function flushDay(date: string, data: Screening[] = screeningsFor(date)): void {
    httpMock.expectOne(`${API_BASE_URL}/movies`).flush(movies);
    httpMock
      .expectOne(
        (req) => req.url === `${API_BASE_URL}/screenings` && req.params.get('date') === date,
      )
      .flush(data);
  }

  it('selects today by default and shows the day picker', async () => {
    await open('/');
    flushDay(today);
    await settle();

    const dayButtons = all('day-button');
    expect(dayButtons.length).toBe(5);
    expect(dayButtons[0].textContent).toBe('Today');
    expect(dayButtons[0].getAttribute('data-date')).toBe(today);
    expect(dayButtons[0].getAttribute('data-selected')).toBe('true');
    expect(dayButtons.slice(1).every((b) => b.getAttribute('data-selected') === 'false')).toBe(
      true,
    );

    for (let offset = 1; offset < 5; offset++) {
      const day = daysFromToday(offset);
      const label = day.toLocaleDateString('en-US', { weekday: 'long' });
      expect(dayButtons[offset].textContent).toBe(label);
      expect(dayButtons[offset].getAttribute('data-date')).toBe(toIsoDate(day));
    }
    expect(el('date-picker')).not.toBeNull();
    expect(el('day-picker')?.contains(el('date-picker'))).toBe(true);
  });

  it('shows one card per movie with a screening that day, screenings ordered by time', async () => {
    await open('/');
    flushDay(today);
    await settle();

    const cards = all('movie-card');
    expect(cards.map((c) => c.getAttribute('data-movie-id'))).toEqual(['1', '3']);

    expect(cards[0].querySelector('[data-testid="movie-title"]')?.textContent).toBe(
      'The Silent Harbor',
    );
    expect(cards[0].querySelector('[data-testid="movie-genre"]')?.textContent).toBe('Drama');
    expect(cards[0].querySelector('[data-testid="movie-runtime"]')?.textContent?.trim()).toBe(
      '128 min',
    );
    expect(cards[0].querySelector('[data-testid="movie-format"]')?.textContent).toBe(
      'PL subtitles',
    );
    expect(cards[1].querySelector('[data-testid="movie-format"]')?.textContent).toBe('PL dubbing');

    const times = Array.from(cards[0].querySelectorAll('[data-testid="screening-button"]')).map(
      (b) => ({
        text: b.textContent?.trim(),
        id: b.getAttribute('data-screening-id'),
      }),
    );
    expect(times).toEqual([
      { text: '16:00', id: '11' },
      { text: '19:30', id: '10' },
    ]);
    expect(el('movie-list')?.contains(cards[0])).toBe(true);
    expect(el('movies-empty')).toBeNull();
    expect(el('movies-loading')).toBeNull();
  });

  it('chooses a day in the datepicker and disables dates before today', async () => {
    await open('/');
    flushDay(today);
    await settle();

    const input = el('date-picker') as HTMLInputElement;
    const datepicker = harness.fixture.debugElement
      .query((d) => d.nativeElement === input)
      .injector.get(MatDatepickerInput);
    expect(datepicker.min?.getTime()).toBe(daysFromToday(0).getTime());

    // Ten days ahead is not one of the five day buttons, so none of them is selected.
    const farDate = daysFromToday(10);
    const farIso = toIsoDate(farDate);
    // The native adapter parses M/D/YYYY as a local date.
    input.value = `${farDate.getMonth() + 1}/${farDate.getDate()}/${farDate.getFullYear()}`;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    await settle();

    expect(router.url).toBe(`/?date=${farIso}`);
    flushDay(farIso);
    await settle();
    expect(all('day-button').filter((b) => b.getAttribute('data-selected') === 'true')).toEqual([]);
    expect(all('movie-card').map((c) => c.getAttribute('data-movie-id'))).toEqual(['1', '3']);
  });

  it('does not choose a date before today typed into the datepicker', async () => {
    await open('/');
    flushDay(today);
    await settle();

    const input = el('date-picker') as HTMLInputElement;
    const datepicker = harness.fixture.debugElement
      .query((d) => d.nativeElement === input)
      .injector.get(MatDatepickerInput);
    const yesterday = daysFromToday(-1);
    input.value = `${yesterday.getMonth() + 1}/${yesterday.getDate()}/${yesterday.getFullYear()}`;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    await settle();

    expect(router.url).toBe('/');
    expect(datepicker.value?.getTime()).toBe(daysFromToday(0).getTime());
    httpMock.expectNone((req) => req.url === `${API_BASE_URL}/screenings`);
  });

  it('shows the loading indicator while requests are in flight', async () => {
    await open('/');
    expect(el('movies-loading')?.textContent).toContain('Loading…');
    expect(all('movie-card').length).toBe(0);
    flushDay(today);
    await settle();
    expect(el('movies-loading')).toBeNull();
  });

  it('shows an error with a Retry button that re-issues the requests', async () => {
    await open('/');
    const screeningsRequest = httpMock.expectOne(
      (req) => req.url === `${API_BASE_URL}/screenings` && req.params.get('date') === today,
    );
    httpMock
      .expectOne(`${API_BASE_URL}/movies`)
      .flush('boom', { status: 500, statusText: 'Server Error' });
    // forkJoin cancels the sibling request once one of them fails.
    expect(screeningsRequest.cancelled).toBe(true);
    await settle();

    expect(el('movies-error')?.textContent).toContain('Failed to load movies');
    expect(all('movie-card').length).toBe(0);

    (el('movies-retry-button') as HTMLButtonElement).click();
    await settle();
    expect(el('movies-loading')).not.toBeNull();
    flushDay(today);
    await settle();
    expect(el('movies-error')).toBeNull();
    expect(all('movie-card').length).toBe(2);
  });

  it('shows the empty state for a day without screenings', async () => {
    await open('/');
    flushDay(today, []);
    await settle();
    expect(el('movies-empty')?.textContent).toContain('No screenings on this day');
    expect(all('movie-card').length).toBe(0);
  });

  it('selects the day given in the URL', async () => {
    await open(`/?date=${tomorrow}`);
    flushDay(tomorrow);
    await settle();
    const selected = all('day-button').filter((b) => b.getAttribute('data-selected') === 'true');
    expect(selected.map((b) => b.getAttribute('data-date'))).toEqual([tomorrow]);
  });

  it.each(['/', '/?date=2000-01-01', '/?date=not-a-date', '/?date=2026-02-30'])(
    'selects today for %s',
    async (url) => {
      await open(url);
      flushDay(today);
      await settle();
      const selected = all('day-button').filter((b) => b.getAttribute('data-selected') === 'true');
      expect(selected.map((b) => b.getAttribute('data-date'))).toEqual([today]);
    },
  );

  it('updates the URL and the movies when another day button is chosen', async () => {
    await open('/');
    flushDay(today);
    await settle();

    const dayTwo = all('day-button')[1];
    const dayTwoDate = dayTwo.getAttribute('data-date') as string;
    dayTwo.click();
    await settle();
    expect(router.url).toBe(`/?date=${dayTwoDate}`);
    flushDay(dayTwoDate, [
      { id: 20, movieId: 2, date: dayTwoDate, time: '21:00', occupiedSeats: [] },
    ]);
    await settle();

    const cards = all('movie-card');
    expect(cards.map((c) => c.getAttribute('data-movie-id'))).toEqual(['2']);
    expect(all('screening-button').map((b) => b.getAttribute('data-screening-id'))).toEqual(['20']);
    expect(all('day-button')[1].getAttribute('data-selected')).toBe('true');
  });

  it('navigates to the seat map when a screening button is clicked', async () => {
    await open('/');
    flushDay(today);
    await settle();

    (all('screening-button')[0] as HTMLButtonElement).click();
    await settle();
    expect(router.url).toBe('/screenings/11/seats');
    // The seat map loads its screening and movie when it opens.
    httpMock.expectOne(`${API_BASE_URL}/screenings/11`).flush({
      id: 11,
      movieId: 1,
      date: today,
      time: '16:00',
      occupiedSeats: [],
    });
    httpMock.expectOne(`${API_BASE_URL}/movies/1`).flush(movies[0]);
  });

  it('redirects unknown URLs to /', async () => {
    await open('/does-not-exist');
    flushDay(today);
    await settle();
    expect(router.url).toBe('/');
  });
});
