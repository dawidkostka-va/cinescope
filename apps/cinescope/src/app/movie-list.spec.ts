import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from './app.routes';

const MOVIES = [
  { id: 1, title: 'A', genre: 'Drama', runtimeMinutes: 128, format: 'PL subtitles' },
  { id: 2, title: 'B', genre: 'Sci-Fi', runtimeMinutes: 96, format: 'PL dubbing' },
];
const SCREENINGS = [
  { id: 5, movieId: 1, date: '2026-09-15', time: '18:00', occupiedSeats: [] },
  { id: 4, movieId: 1, date: '2026-09-15', time: '16:00', occupiedSeats: [] },
  { id: 6, movieId: 2, date: '2026-09-16', time: '10:00', occupiedSeats: [] },
];

describe('movie list', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 8, 15, 12, 0) });
    TestBed.configureTestingModule({
      providers: [provideRouter(appRoutes), provideHttpClient(), provideHttpClientTesting(), provideNativeDateAdapter()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => vi.useRealTimers());

  const el = () => harness.routeNativeElement as HTMLElement;
  const q = (id: string) => Array.from(el().querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
  async function respond(path: string, body: object | null, status = 200) {
    for (let i = 0; i < 100; i++) {
      const req = http.match('http://localhost:3000' + path).find((r) => !r.cancelled);
      if (req) {
        if (status === 200) req.flush(body as object);
        else req.flush('', { status, statusText: 'err' });
        return;
      }
      await new Promise((r) => setTimeout(r, 5));
    }
    throw new Error('no request ' + path);
  }
  async function settle() {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  it('shows day buttons, cards for the selected day and handles the URL', async () => {
    const nav = harness.navigateByUrl('/?date=2026-09-15');
    await respond('/movies', MOVIES);
    await respond('/screenings', SCREENINGS);
    await nav;
    await settle();
    expect(q('day-button').map((b) => b.textContent!.trim())).toEqual(['Today', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
    expect(q('day-button')[0].getAttribute('data-selected')).toBe('true');
    expect(q('day-button')[1].getAttribute('data-date')).toBe('2026-09-16');
    expect(q('movie-card').length).toBe(1);
    expect(q('screening-button').map((b) => b.textContent!.trim())).toEqual(['16:00', '18:00']);
    expect(q('movie-runtime')[0].textContent).toBe('128 min');

    q('day-button')[1].click();
    await settle();
    expect(TestBed.inject(Router).url).toBe('/?date=2026-09-16');
    expect(q('movie-card').length).toBe(1);
    expect(q('movie-title')[0].textContent).toBe('B');
    expect(q('day-button')[1].getAttribute('data-selected')).toBe('true');

    q('day-button')[2].click();
    await settle();
    expect(q('movie-card').length).toBe(0);
    expect(q('movies-empty')[0].textContent).toBe('No screenings on this day');
  });

  it('falls back to today for invalid or past dates and supports retry', async () => {
    const nav = harness.navigateByUrl('/?date=2026-09-01');
    await respond('/movies', null, 500);
    await nav;
    await settle();
    expect(q('movies-error')[0].textContent).toBe('Failed to load movies');
    expect(q('day-button')[0].getAttribute('data-selected')).toBe('true');
    q('movies-retry-button')[0].click();
    await settle();
    expect(q('movies-loading').length).toBe(1);
    await respond('/movies', MOVIES);
    await respond('/screenings', SCREENINGS);
    await settle();
    expect(q('movies-loading').length).toBe(0);
    expect(q('movie-card').length).toBe(1);
  });
});
