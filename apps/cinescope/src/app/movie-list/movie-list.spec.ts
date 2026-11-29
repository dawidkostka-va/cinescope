import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { toIsoDate } from '../core/dates';
import { MovieList } from './movie-list';

const movies = [
  { id: 1, title: 'A', genre: 'Drama', runtimeMinutes: 128, format: 'PL dubbing' },
  { id: 2, title: 'B', genre: 'Comedy', runtimeMinutes: 90, format: 'PL subtitles' },
];

function setup(query: Record<string, string> = {}) {
  const params = new BehaviorSubject(convertToParamMap(query));
  const router = { navigate: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideNativeDateAdapter(),
      { provide: ActivatedRoute, useValue: { queryParamMap: params } },
      { provide: Router, useValue: router },
    ],
  });
  const fixture = TestBed.createComponent(MovieList);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const root = fixture.nativeElement as HTMLElement;
  const q = (id: string) => Array.from(root.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
  return { fixture, http, q, router };
}

describe('MovieList', () => {
  const today = toIsoDate(new Date());

  it("shows loading, then today's movies with ordered screenings", () => {
    const { fixture, http, q, router } = setup();
    expect(q('movies-loading')).toHaveLength(1);
    http.expectOne('http://localhost:3000/movies').flush(movies);
    http.expectOne('http://localhost:3000/screenings').flush([
      { id: 5, movieId: 2, date: today, time: '21:00', occupiedSeats: [] },
      { id: 4, movieId: 2, date: today, time: '15:00', occupiedSeats: [] },
      { id: 6, movieId: 1, date: '2000-01-01', time: '10:00', occupiedSeats: [] },
    ]);
    fixture.detectChanges();
    expect(q('movies-loading')).toHaveLength(0);
    expect(q('movie-card')).toHaveLength(1);
    expect(q('movie-runtime')[0].textContent).toBe('90 min');
    expect(q('screening-button').map((b) => b.textContent!.trim())).toEqual(['15:00', '21:00']);
    expect(q('day-button')).toHaveLength(5);
    expect(q('day-button')[0].textContent!.trim()).toBe('Today');
    expect(q('day-button')[0].dataset['selected']).toBe('true');
    q('screening-button')[0].click();
    expect(router.navigate).toHaveBeenCalledWith(['/screenings', 4, 'seats']);
  });

  it('shows the empty state for a day without screenings and ignores past dates', () => {
    const { fixture, http, q } = setup({ date: '2000-01-01' });
    http.expectOne('http://localhost:3000/movies').flush(movies);
    http.expectOne('http://localhost:3000/screenings').flush([]);
    fixture.detectChanges();
    expect(q('movies-empty')[0].textContent).toBe('No screenings on this day');
    expect(q('movie-card')).toHaveLength(0);
    expect(q('day-button')[0].dataset['selected']).toBe('true');
  });

  it('shows an error with retry', () => {
    const { fixture, http, q } = setup();
    http.expectOne('http://localhost:3000/movies').flush('', { status: 500, statusText: 'err' });
    fixture.detectChanges();
    expect(q('movies-error')[0].textContent).toContain('Failed to load movies');
    q('movies-retry-button')[0].click();
    fixture.detectChanges();
    expect(q('movies-loading')).toHaveLength(1);
    http.expectOne('http://localhost:3000/movies');
  });
});
