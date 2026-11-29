import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BookingService } from '../core/booking.service';
import { SeatMapComponent } from './seat-map';

describe('SeatMapComponent', () => {
  function setup() {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map([['id', '1']]) } } },
      ],
    });
    const fixture = TestBed.createComponent(SeatMapComponent);
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne('http://localhost:3000/screenings/1')
      .flush({ id: 1, movieId: 1, date: '2026-09-15', time: '16:00', occupiedSeats: ['R3C7', 'R15C5', 'R15C6'] });
    http
      .expectOne('http://localhost:3000/movies/1')
      .flush({ id: 1, title: 'T', genre: 'G', runtimeMinutes: 100, format: 'PL dubbing' });
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const q = (el: HTMLElement, id: string) => [...el.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)];

  it('draws 308 selectable elements with aisles and labels', () => {
    const el = setup();
    expect(q(el, 'seat-row').length).toBe(15);
    expect(q(el, 'seat').length).toBe(296);
    expect(q(el, 'couch').length).toBe(12);
    expect(q(el, 'aisle').length).toBe(30);
    expect(q(el, 'row-label-left').length).toBe(15);
    expect(q(el, 'row-label-right').length).toBe(15);
    expect(q(el, 'seat').filter((s) => s.dataset['state'] === 'accessible').length).toBe(6);
    expect(q(el, 'seat').filter((s) => s.dataset['state'] === 'unavailable').length).toBe(1);
    expect(q(el, 'couch').filter((s) => s.dataset['state'] === 'unavailable').length).toBe(1);
    expect(q(el, 'seat-map-subtitle')[0].textContent).toBe('Show Date: Tuesday 15 Sep 16:00');
  });

  it('selects, caps at 10 and summarises', () => {
    const el = setup();
    const seats = q(el, 'seat');
    seats.find((s) => s.dataset['row'] === '7' && s.dataset['column'] === '12')!.click();
    seats.find((s) => s.dataset['row'] === '7' && s.dataset['column'] === '11')!.click();
    q(el, 'couch')[0].click();
    const booking = TestBed.inject(BookingService);
    expect(booking.state().seats.length).toBe(4);
    expect(booking.total()).toBe(32 + 32 + 89);
    expect(booking.items().map((i) => (i.couch ? `${i.colStart}-${i.colEnd}` : i.colStart))).toEqual([11, 12, '1-2']);
    // occupied seat ignored
    seats.find((s) => s.dataset['row'] === '3' && s.dataset['column'] === '7')!.click();
    expect(booking.state().seats.length).toBe(4);
  });
});
