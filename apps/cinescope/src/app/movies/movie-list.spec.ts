import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { startOfToday, toIso } from '../core/dates';
import { MovieList } from './movie-list';

describe('MovieList', () => {
  const today = toIso(startOfToday());
  const movies = [
    { id: 1, title: 'A', genre: 'Drama', runtimeMinutes: 128, format: 'PL dubbing' },
    { id: 2, title: 'B', genre: 'Sci-Fi', runtimeMinutes: 90, format: 'PL subtitles' },
    { id: 3, title: 'C', genre: 'Comedy', runtimeMinutes: 100, format: 'PL subtitles' },
  ];
  const screenings = [
    { id: 1, movieId: 1, date: today, time: '18:00', occupiedSeats: [] },
    { id: 2, movieId: 1, date: today, time: '10:00', occupiedSeats: [] },
    { id: 3, movieId: 2, date: '2030-01-01', time: '12:00', occupiedSeats: [] },
    { id: 4, movieId: 3, date: today, time: '11:00', occupiedSeats: [] },
  ];

  const setup = async (url: string) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: MovieList }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNativeDateAdapter(),
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const http = TestBed.inject(HttpTestingController);
    const el: HTMLElement = harness.routeNativeElement!;
    return { harness, http, el };
  };

  const flush = (http: HttpTestingController) => {
    http.expectOne('http://localhost:3000/movies').flush(movies);
    http.expectOne('http://localhost:3000/screenings').flush(screenings);
  };

  it('shows loading, then today’s cards ordered by time', async () => {
    const { harness, http, el } = await setup('/?date=garbage');
    expect(el.querySelector('[data-testid=movies-loading]')?.textContent).toBe('Loading…');
    flush(http);
    harness.detectChanges();
    expect(el.querySelector('[data-testid=movies-loading]')).toBeNull();
    const cards = el.querySelectorAll('[data-testid=movie-card]');
    expect(cards.length).toBe(2);
    expect(cards[0].querySelector('[data-testid=movie-runtime]')?.textContent).toBe('128 min');
    expect(
      Array.from(cards[0].querySelectorAll('[data-testid=screening-button]')).map((b) =>
        b.textContent?.trim(),
      ),
    ).toEqual(['10:00', '18:00']);
    const days = el.querySelectorAll<HTMLElement>('[data-testid=day-button]');
    expect(days.length).toBe(5);
    expect(days[0].textContent?.trim()).toBe('Today');
    expect(days[0].dataset['selected']).toBe('true');
    expect(days[1].dataset['selected']).toBe('false');
  });

  it('shows the empty state for another day', async () => {
    const { harness, http, el } = await setup('/?date=2030-01-01');
    flush(http);
    harness.detectChanges();
    expect(el.querySelectorAll('[data-testid=movie-card]').length).toBe(1);
    await harness.navigateByUrl('/?date=2030-01-02');
    expect(el.querySelector('[data-testid=movies-empty]')?.textContent).toBe(
      'No screenings on this day',
    );
    expect(el.querySelectorAll('[data-testid=day-button][data-selected=true]').length).toBe(0);
    expect((el.querySelector('[data-testid=date-picker]') as HTMLInputElement).value).toContain(
      '2030',
    );
  });

  it('shows an error with retry', async () => {
    const second = await setup('/');
    second.http
      .expectOne('http://localhost:3000/movies')
      .flush('x', { status: 500, statusText: 'e' });
    second.harness.detectChanges();
    expect(second.el.querySelector('[data-testid=movies-error]')?.textContent).toBe(
      'Failed to load movies',
    );
    (second.el.querySelector('[data-testid=movies-retry-button]') as HTMLElement).click();
    second.harness.detectChanges();
    expect(second.el.querySelector('[data-testid=movies-loading]')).not.toBeNull();
  });
});
