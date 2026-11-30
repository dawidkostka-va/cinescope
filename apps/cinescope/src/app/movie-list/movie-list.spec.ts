import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from '../app.routes';
import { addDays, startOfToday, toIsoDate } from '../dates';

describe('MovieList', () => {
  it('shows days, loading, movies and empty states', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(appRoutes), provideNativeDateAdapter()],
    });
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/?date=2001-01-01');
    harness.detectChanges();
    const el = harness.routeNativeElement as HTMLElement;
    const q = (id: string) => Array.from(el.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];
    const today = toIsoDate(startOfToday());
    const tomorrow = toIsoDate(addDays(startOfToday(), 1));

    const buttons = q('day-button');
    expect(buttons.length).toBe(5);
    expect(buttons[0].textContent?.trim()).toBe('Today');
    expect(buttons[0].getAttribute('data-selected')).toBe('true');
    expect(buttons[0].getAttribute('data-date')).toBe(today);
    expect(q('movies-loading').length).toBe(1);
    expect(q('movie-card').length).toBe(0);

    http.expectOne('http://localhost:3000/movies').flush([
      { id: 1, title: 'A', genre: 'Drama', runtimeMinutes: 128, format: 'PL dubbing' },
      { id: 2, title: 'B', genre: 'Comedy', runtimeMinutes: 90, format: 'PL subtitles' },
    ]);
    http.expectOne('http://localhost:3000/screenings').flush([
      { id: 1, movieId: 1, date: today, time: '18:00', occupiedSeats: [] },
      { id: 2, movieId: 1, date: today, time: '16:00', occupiedSeats: [] },
      { id: 3, movieId: 2, date: tomorrow, time: '12:00', occupiedSeats: [] },
    ]);
    harness.detectChanges();

    expect(q('movies-loading').length).toBe(0);
    expect(q('movie-card').length).toBe(1);
    expect(q('movie-runtime')[0].textContent).toBe('128 min');
    expect(q('screening-button').map((b) => b.textContent?.trim())).toEqual(['16:00', '18:00']);

    buttons[1].click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe(`/?date=${tomorrow}`);
    expect(q('movie-card').length).toBe(1);
    expect(q('screening-button').length).toBe(1);

    buttons[2].click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(q('movies-empty')[0].textContent).toBe('No screenings on this day');
    expect(q('movie-card').length).toBe(0);
  });
});
