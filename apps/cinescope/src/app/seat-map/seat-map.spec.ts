import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { SeatMapComponent } from './seat-map';

describe('SeatMapComponent', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: {
            screening: () =>
              of({
                id: 1,
                movieId: 1,
                date: '2026-09-15',
                time: '16:00',
                occupiedSeats: ['R3C7', 'R15C5'],
              }),
            movie: () =>
              of({ id: 1, title: 'T', genre: 'G', runtimeMinutes: 100, format: 'PL dubbing' }),
          },
        },
      ],
    });
  });

  function setup() {
    const fixture = TestBed.createComponent(SeatMapComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders 308 selectable elements, 15 rows and 30 aisles', () => {
    const el = setup();
    expect(el.querySelectorAll('[data-testid=seat]').length).toBe(296);
    expect(el.querySelectorAll('[data-testid=couch]').length).toBe(12);
    expect(el.querySelectorAll('[data-testid=seat-row]').length).toBe(15);
    expect(el.querySelectorAll('[data-testid=aisle]').length).toBe(30);
    expect(el.querySelectorAll('[data-testid=seat][data-state=accessible]').length).toBe(6);
    expect(
      el.querySelector('[data-testid=couch][data-column-start="5"]')?.getAttribute('data-state'),
    ).toBe('unavailable');
    expect(
      el
        .querySelector('[data-testid=seat][data-row="3"][data-column="7"]')
        ?.getAttribute('data-state'),
    ).toBe('unavailable');
    expect(el.querySelector('[data-testid=seat-map-subtitle]')?.textContent).toBe(
      'Show Date: Tuesday 15 Sep 16:00',
    );
  });

  it('selects seats and couches and enforces the cap', () => {
    const el = setup();
    const booking = TestBed.inject(BookingService);
    const click = (selector: string) => {
      (el.querySelector(selector) as HTMLElement).click();
    };
    click('[data-testid=seat][data-row="7"][data-column="12"]');
    click('[data-testid=couch][data-column-start="1"]');
    expect(booking.booking()?.seats).toEqual(['R7C12', 'R15C1', 'R15C2']);
    expect(booking.total()).toBe(121);
    for (let c = 5; c <= 11; c++) click(`[data-testid=seat][data-row="8"][data-column="${c}"]`);
    expect(booking.booking()?.seats.length).toBe(10);
    click('[data-testid=seat][data-row="9"][data-column="5"]');
    expect(booking.booking()?.seats.length).toBe(10);
    click('[data-testid=couch][data-column-start="1"]');
    expect(booking.booking()?.seats.length).toBe(8);
  });
});
