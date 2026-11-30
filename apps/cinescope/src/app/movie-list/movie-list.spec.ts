import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { API_BASE_URL } from '../cinema-api';
import { addDays, startOfDay, toIsoDate } from '../dates';
import { Movie, Screening } from '../models';
import { MovieList } from './movie-list';

const movies: Movie[] = [
  { id: 1, title: 'The Silent Harbor', genre: 'Drama', runtimeMinutes: 128, format: 'PL subtitles' },
  { id: 2, title: 'Paws & Claws', genre: 'Animation', runtimeMinutes: 96, format: 'PL dubbing' },
];

const today = toIsoDate(startOfDay(new Date()));

function screening(id: number, movieId: number, date: string, time: string): Screening {
  return { id, movieId, date, time, occupiedSeats: [] };
}

describe('MovieList', () => {
  let http: HttpTestingController;
  let router: Router;
  let query: Record<string, string>;

  beforeEach(() => {
    query = {};
    TestBed.configureTestingModule({
      imports: [MovieList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNativeDateAdapter(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useFactory: () => ({ queryParamMap: of(convertToParamMap(query)) }),
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  function setup(queryParams: Record<string, string> = {}) {
    query = queryParams;
    const fixture = TestBed.createComponent(MovieList);
    settle(fixture);
    return fixture;
  }

  function settle(fixture: { detectChanges: () => void }) {
    TestBed.flushEffects();
    fixture.detectChanges();
  }

  function respond(fixture: { detectChanges: () => void }, body: { movies: Movie[]; screenings: Screening[] }) {
    http.expectOne(`${API_BASE_URL}/movies`).flush(body.movies);
    http.expectOne((req) => req.url === `${API_BASE_URL}/screenings`).flush(body.screenings);
    settle(fixture);
  }

  function byTestId(root: HTMLElement, id: string): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
  }

  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  it('shows the loading indicator and no cards while the requests are in flight', () => {
    const fixture = setup();
    const el: HTMLElement = fixture.nativeElement;
    expect(byTestId(el, 'movies-loading').length).toBe(1);
    expect(byTestId(el, 'movie-card').length).toBe(0);
    // Discard the requests left in flight by this test.
    http.match(() => true);
  });

  it('shows one card per movie with a screening on the day, with sorted screening buttons', () => {
    const fixture = setup();
    respond(fixture, {
      movies,
      screenings: [
        screening(11, 1, today, '19:30'),
        screening(10, 1, today, '16:00'),
        screening(12, 1, '2999-01-01', '10:00'),
      ],
    });
    const el: HTMLElement = fixture.nativeElement;

    const cards = byTestId(el, 'movie-card');
    expect(cards.length).toBe(1);
    expect(cards[0].dataset['movieId']).toBe('1');
    expect(byTestId(el, 'movie-title')[0].textContent?.trim()).toBe('The Silent Harbor');
    expect(byTestId(el, 'movie-genre')[0].textContent?.trim()).toBe('Drama');
    expect(byTestId(el, 'movie-runtime')[0].textContent?.trim()).toBe('128 min');
    expect(byTestId(el, 'movie-format')[0].textContent?.trim()).toBe('PL subtitles');

    const buttons = byTestId(el, 'screening-button');
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['16:00', '19:30']);
    expect(buttons.map((b) => b.dataset['screeningId'])).toEqual(['10', '11']);
    expect(byTestId(el, 'movies-loading').length).toBe(0);
  });

  it('clicking a screening button opens its seat map', () => {
    const fixture = setup();
    respond(fixture, { movies, screenings: [screening(10, 2, today, '16:00')] });
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    byTestId(fixture.nativeElement, 'screening-button')[0].click();

    expect(navigate).toHaveBeenCalledWith(['/screenings', 10, 'seats']);
  });

  it('shows the empty text when no movie has a screening on the day', () => {
    const fixture = setup();
    respond(fixture, { movies, screenings: [] });
    const el: HTMLElement = fixture.nativeElement;

    expect(byTestId(el, 'movies-empty')[0].textContent?.trim()).toBe('No screenings on this day');
    expect(byTestId(el, 'movie-card').length).toBe(0);
  });

  it('shows the error state and Retry re-issues the requests', () => {
    const fixture = setup();
    const el: HTMLElement = fixture.nativeElement;
    http.expectOne(`${API_BASE_URL}/movies`).flush('boom', { status: 500, statusText: 'Server Error' });
    // forkJoin has cancelled the screenings request; discard it.
    http.match((req) => req.url === `${API_BASE_URL}/screenings`);
    settle(fixture);

    expect(byTestId(el, 'movies-error')[0].textContent?.trim()).toBe('Failed to load movies');
    expect(byTestId(el, 'movie-card').length).toBe(0);

    byTestId(el, 'movies-retry-button')[0].click();
    settle(fixture);
    expect(byTestId(el, 'movies-loading').length).toBe(1);
    respond(fixture, { movies, screenings: [screening(10, 1, today, '16:00')] });
    expect(byTestId(el, 'movie-card').length).toBe(1);
    expect(byTestId(el, 'movies-error').length).toBe(0);
  });

  it('selects today by default and renders five day buttons with weekday labels', () => {
    const fixture = setup();
    respond(fixture, { movies, screenings: [] });
    const days = byTestId(fixture.nativeElement, 'day-button');

    expect(days.map((d) => d.dataset['date'])).toEqual(
      [0, 1, 2, 3, 4].map((offset) => toIsoDate(addDays(startOfDay(new Date()), offset))),
    );
    expect(days.map((d) => d.dataset['selected'])).toEqual(['true', 'false', 'false', 'false', 'false']);
    expect(days[0].textContent?.trim()).toBe('Today');
    expect(byTestId(fixture.nativeElement, 'date-picker').length).toBe(1);
  });

  it('a date in the URL selects that day and is requested from the backend', () => {
    const date = '2999-01-15';
    const fixture = setup({ date });
    http.expectOne(`${API_BASE_URL}/movies`).flush(movies);
    const screenings = http.expectOne((req) => req.url === `${API_BASE_URL}/screenings`);
    expect(screenings.request.params.get('date')).toBe(date);
    screenings.flush([screening(20, 2, date, '20:00')]);
    settle(fixture);

    const el: HTMLElement = fixture.nativeElement;
    expect(byTestId(el, 'day-button').every((d) => d.dataset['selected'] === 'false')).toBe(true);
    expect(byTestId(el, 'movie-card')[0].dataset['movieId']).toBe('2');
  });

  const badDates: Record<string, string>[] = [{}, { date: 'not-a-date' }, { date: '2000-01-01' }];
  it.each(badDates)(
    'a missing, invalid or past date in the URL selects today (%j)',
    (queryParams) => {
      const fixture = setup(queryParams);
      http.expectOne(`${API_BASE_URL}/movies`).flush(movies);
      const screenings = http.expectOne((req) => req.url === `${API_BASE_URL}/screenings`);
      expect(screenings.request.params.get('date')).toBe(today);
      screenings.flush([]);
      settle(fixture);
      expect(byTestId(fixture.nativeElement, 'day-button')[0].dataset['selected']).toBe('true');
    },
  );
});
