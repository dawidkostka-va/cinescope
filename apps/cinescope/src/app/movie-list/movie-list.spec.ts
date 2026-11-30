import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Movie, Screening } from '../cinema-api';
import { toIsoDate } from '../dates';
import { MovieList } from './movie-list';

const movies: Movie[] = [
  { id: 1, title: 'The Silent Harbor', genre: 'Drama', runtimeMinutes: 128, format: 'PL subtitles' },
  { id: 2, title: 'Neon Circuit', genre: 'Sci-Fi', runtimeMinutes: 142, format: 'PL subtitles' },
  { id: 3, title: 'Paws & Claws', genre: 'Animation', runtimeMinutes: 96, format: 'PL dubbing' },
];

const today = toIsoDate(new Date());
const screening = (id: number, movieId: number, time: string): Screening => ({
  id,
  movieId,
  date: today,
  time,
  occupiedSeats: [],
});

describe('MovieList', () => {
  let fixture: ComponentFixture<MovieList>;
  let http: HttpTestingController;
  let queryParams: Record<string, string> = {};

  beforeEach(async () => {
    queryParams = {};
    await TestBed.configureTestingModule({
      imports: [MovieList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNativeDateAdapter(),
        {
          provide: ActivatedRoute,
          useFactory: () => ({ queryParamMap: of(convertToParamMap(queryParams)) }) as unknown as ActivatedRoute,
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function render(): void {
    fixture = TestBed.createComponent(MovieList);
    fixture.detectChanges();
  }

  /** Lets the resource's promise settle, then re-renders. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  function respondWithMovies(date: string, screenings: Screening[]): void {
    http.expectOne('http://localhost:3000/movies').flush(movies);
    http.expectOne((req) => req.url === 'http://localhost:3000/screenings' && req.params.get('date') === date).flush(screenings);
  }

  const query = (testId: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);
  const queryAll = (testId: string): HTMLElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll(`[data-testid="${testId}"]`));

  it('shows a loading indicator and no cards while the requests are in flight', async () => {
    render();
    expect(query('movies-loading')).not.toBeNull();
    expect(queryAll('movie-card')).toHaveLength(0);
    respondWithMovies(today, []);
    await settle();
    expect(query('movies-loading')).toBeNull();
  });

  it('renders the day picker with Today and four weekday buttons, Today selected', async () => {
    render();
    const buttons = queryAll('day-button');
    expect(buttons).toHaveLength(5);
    expect(buttons[0].textContent?.trim()).toBe('Today');
    expect(buttons[0].getAttribute('data-selected')).toBe('true');
    expect(buttons[1].getAttribute('data-selected')).toBe('false');
    expect(buttons[0].getAttribute('data-date')).toBe(today);
    expect(query('date-picker')).not.toBeNull();
    respondWithMovies(today, []);
    await settle();
  });

  it('renders one card per movie with a screening, with its details and screening buttons ordered by time', async () => {
    render();
    respondWithMovies(today, [screening(7, 1, '19:30'), screening(6, 1, '16:00'), screening(9, 3, '10:30')]);
    await settle();

    const cards = queryAll('movie-card');
    expect(cards.map((card) => card.getAttribute('data-movie-id'))).toEqual(['1', '3']);
    expect(cards[0].querySelector('[data-testid="movie-title"]')?.textContent).toBe('The Silent Harbor');
    expect(cards[0].querySelector('[data-testid="movie-genre"]')?.textContent).toBe('Drama');
    expect(cards[0].querySelector('[data-testid="movie-runtime"]')?.textContent).toBe('128 min');
    expect(cards[0].querySelector('[data-testid="movie-format"]')?.textContent).toBe('PL subtitles');

    const buttons = Array.from(cards[0].querySelectorAll('[data-testid="screening-button"]')) as HTMLElement[];
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['16:00', '19:30']);
    expect(buttons.map((b) => b.getAttribute('data-screening-id'))).toEqual(['6', '7']);
  });

  it('shows the empty state when no movie has a screening that day', async () => {
    render();
    respondWithMovies(today, []);
    await settle();
    expect(query('movies-empty')?.textContent).toContain('No screenings on this day');
    expect(queryAll('movie-card')).toHaveLength(0);
    expect(query('movie-list')).toBeNull();
  });

  it('shows the error state, and Retry re-issues the requests', async () => {
    render();
    http.expectOne('http://localhost:3000/movies').flush({}, { status: 500, statusText: 'Server Error' });
    http.expectOne((req) => req.url === 'http://localhost:3000/screenings').flush({}, { status: 500, statusText: 'Server Error' });
    await settle();

    expect(query('movies-error')?.textContent).toContain('Failed to load movies');
    expect(queryAll('movie-card')).toHaveLength(0);

    (query('movies-retry-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(query('movies-loading')).not.toBeNull();
    respondWithMovies(today, [screening(1, 2, '15:00')]);
    await settle();
    expect(query('movies-error')).toBeNull();
    expect(queryAll('movie-card')).toHaveLength(1);
  });

  it('selects the day given in the URL', async () => {
    queryParams = { date: '2099-01-02' };
    render();
    respondWithMovies('2099-01-02', []);
    await settle();
    expect(query('movies-empty')).not.toBeNull();
    expect(queryAll('day-button').every((b) => b.getAttribute('data-selected') === 'false')).toBe(true);
  });

  it('falls back to today for an invalid or past date in the URL', async () => {
    queryParams = { date: '2001-01-01' };
    render();
    respondWithMovies(today, []);
    await settle();
    expect(queryAll('day-button')[0].getAttribute('data-selected')).toBe('true');
  });
});
