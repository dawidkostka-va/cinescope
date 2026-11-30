import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from '../app.routes';
import { BookingService } from '../booking.service';

async function open(occupied: string[]) {
  sessionStorage.clear();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(appRoutes)],
  });
  const http = TestBed.inject(HttpTestingController);
  const harness = await RouterTestingHarness.create();
  const nav = harness.navigateByUrl('/screenings/1/seats');
  const next = async (url: string) => {
    let found: ReturnType<typeof http.match> = [];
    await vi.waitFor(() => {
      found = http.match(url);
      if (!found.length) throw new Error('no request');
    });
    return found[0];
  };
  (await next('http://localhost:3000/screenings/1')).flush({ id: 1, movieId: 1, date: '2026-09-15', time: '16:00', occupiedSeats: occupied });
  (await next('http://localhost:3000/movies/1')).flush({ id: 1, title: 'T', genre: 'G', runtimeMinutes: 1, format: 'PL dubbing' });
  await nav;
  harness.detectChanges();
  return harness;
}

describe('SeatMap', () => {
  it('draws the auditorium', async () => {
    const h = await open(['R3C7', 'R15C5']);
    const el: HTMLElement = h.routeNativeElement as HTMLElement;
    const q = (id: string) => Array.from(el.querySelectorAll(`[data-testid="${id}"]`));
    expect(q('seat').length).toBe(296);
    expect(q('couch').length).toBe(12);
    expect(q('aisle').length).toBe(30);
    expect(q('seat-row').length).toBe(15);
    expect(q('row-label-left').length).toBe(15);
    expect(el.querySelector('[data-testid="seat-map-subtitle"]')?.textContent).toBe('Show Date: Tuesday 15 Sep 16:00');
    expect(q('seat').filter((s) => s.getAttribute('data-state') === 'accessible').length).toBe(6);
    expect(el.querySelector('[data-testid="seat"][data-row="3"][data-column="7"]')?.getAttribute('data-state')).toBe('unavailable');
    expect(el.querySelector('[data-testid="couch"][data-column-start="5"]')?.getAttribute('data-state')).toBe('unavailable');
    expect(el.querySelector('[data-testid="seat"][data-row="1"]')?.getAttribute('data-column')).toBe('5');
    expect(q('legend-item').map((e) => e.textContent?.trim())).toEqual(['Available', 'Selected', 'Unavailable', 'Accessible']);
  });

  it('selects seats, caps at 10 and feeds the booking', async () => {
    const h = await open([]);
    const el: HTMLElement = h.routeNativeElement as HTMLElement;
    const click = (sel: string) => {
      (el.querySelector(sel) as HTMLElement).click();
      h.detectChanges();
    };
    click('[data-testid="seat"][data-row="7"][data-column="12"]');
    click('[data-testid="seat"][data-row="7"][data-column="11"]');
    click('[data-testid="couch"][data-column-start="1"]');
    expect(el.querySelector('[data-testid="selected-seats-count"]')?.textContent).toBe('Selected seats: 4');
    const lines = Array.from(el.querySelectorAll('[data-testid="selected-seats-row"]')).map((e) => e.textContent);
    expect(lines).toEqual(['Row 7: 11, 12', 'Row 15: 1-2']);
    const booking = TestBed.inject(BookingService);
    expect(booking.total()).toBe(32 * 2 + 89);
    click('[data-testid="couch"][data-column-start="3"]');
    click('[data-testid="couch"][data-column-start="5"]');
    click('[data-testid="couch"][data-column-start="7"]');
    expect(booking.seats().length).toBe(10);
    click('[data-testid="seat"][data-row="2"][data-column="5"]');
    expect(booking.seats().length).toBe(10);
    click('[data-testid="couch"][data-column-start="7"]');
    expect(booking.seats().length).toBe(8);
  });
});
