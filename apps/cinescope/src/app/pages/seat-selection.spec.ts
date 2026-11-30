import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BookingService } from '../core/booking.service';
import { SeatSelectionPage } from './seat-selection';

describe('SeatSelectionPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  it('renders the map, states and enforces the seat limit', async () => {
    const fixture = TestBed.createComponent(SeatSelectionPage);
    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:3000/screenings/1').flush({
      id: 1,
      movieId: 1,
      date: '2026-09-15',
      time: '16:00',
      occupiedSeats: ['R3C7', 'R15C5', 'R1C10'],
    });
    http.expectOne('http://localhost:3000/movies/1').flush({ id: 1 });
    await fixture.whenStable();
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const q = (s: string) => Array.from(el.querySelectorAll<HTMLElement>(`[data-testid="${s}"]`));
    expect(q('seat').length + q('couch').length).toBe(308);
    expect(q('aisle')).toHaveLength(30);
    expect(q('seat').filter((s) => s.dataset['state'] === 'accessible')).toHaveLength(5);
    expect(q('couch').filter((s) => s.dataset['state'] === 'unavailable')).toHaveLength(1);
    expect(q('seat-map-subtitle')[0].textContent).toBe('Show Date: Tuesday 15 Sep 16:00');

    const couches = q('couch').filter((c) => c.dataset['state'] === 'available');
    for (const couch of couches.slice(0, 5)) couch.click();
    fixture.detectChanges();
    expect(TestBed.inject(BookingService).seatCount()).toBe(10);
    expect(q('selected-seats-count')[0].textContent).toBe('Selected seats: 10');

    q('seat')[40].click();
    fixture.detectChanges();
    expect(TestBed.inject(BookingService).seatCount()).toBe(10);
  });
});
