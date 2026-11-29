import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BookingService } from '../core/booking.service';
import { ToastService } from '../core/toast.service';
import { SeatMap } from './seat-map';

describe('SeatMap', () => {
  const setup = async () => {
    sessionStorage.clear();
    const toast = { show: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNativeDateAdapter(),
        { provide: ToastService, useValue: toast },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map([['id', '1']]) } } },
      ],
    });
    const fixture = TestBed.createComponent(SeatMap);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:3000/screenings/1').flush({
      id: 1,
      movieId: 1,
      date: '2026-09-15',
      time: '16:00',
      occupiedSeats: ['R3C7', 'R15C5', 'R15C6', 'R1C10'],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const q = (sel: string) => Array.from(el.querySelectorAll<HTMLElement>(sel));
    return { fixture, el, q, toast };
  };

  it('renders the auditorium geometry', async () => {
    const { q, el } = await setup();
    expect(q('[data-testid=seat-row]').length).toBe(15);
    expect(q('[data-testid=seat]').length).toBe(296);
    expect(q('[data-testid=couch]').length).toBe(12);
    expect(q('[data-testid=aisle]').length).toBe(30);
    expect(q('[data-testid=seat-row][data-row="1"] [data-testid=seat]').length).toBe(20);
    expect(q('[data-testid=seat-row][data-row="1"] [data-testid=seat]')[0].textContent).toBe('5');
    expect(q('[data-testid=seat-row][data-row="12"] [data-testid=seat]').length).toBe(24);
    expect(q('[data-testid=seat][data-state=accessible]').length).toBe(5);
    expect(q('[data-testid=row-label-left]').length).toBe(15);
    expect(q('[data-testid=row-label-right]')[14].textContent).toBe('15');
    expect(el.querySelector('[data-testid=seat-map-subtitle]')?.textContent).toBe(
      'Show Date: Tuesday 15 Sep 16:00',
    );
    expect(q('[data-testid=couch][data-column-start="5"]')[0].dataset['state']).toBe('unavailable');
    expect(q('[data-testid=seat][data-row="3"][data-column="7"]')[0].dataset['state']).toBe(
      'unavailable',
    );
    expect(q('[data-testid=seat][data-row="1"][data-column="10"]')[0].dataset['state']).toBe(
      'unavailable',
    );
  });

  it('selects seats and couches, respects the limit', async () => {
    const { fixture, q, toast, el } = await setup();
    const click = (sel: string) => {
      q(sel)[0].click();
      fixture.detectChanges();
    };
    click('[data-testid=seat][data-row="7"][data-column="12"]');
    click('[data-testid=seat][data-row="7"][data-column="11"]');
    click('[data-testid=couch][data-column-start="1"]');
    expect(el.querySelector('[data-testid=selected-seats-count]')?.textContent).toBe(
      'Selected seats: 4',
    );
    expect(q('[data-testid=selected-seats-row]').map((r) => r.textContent)).toEqual([
      'Row 7: 11, 12',
      'Row 15: 1-2',
    ]);
    expect(TestBed.inject(BookingService).total()).toBe(32 + 32 + 89);
    for (const c of [5, 6, 7, 8]) {
      click(`[data-testid=seat][data-row="9"][data-column="${c}"]`);
    }
    click('[data-testid=couch][data-column-start="3"]');
    expect(toast.show).not.toHaveBeenCalled();
    click('[data-testid=seat][data-row="9"][data-column="9"]');
    expect(toast.show).toHaveBeenCalledWith('Maximum 10 seats per booking');
    expect(
      q('[data-testid=seat][data-state=selected], [data-testid=couch][data-state=selected]').length,
    ).toBe(8);
    click('[data-testid=couch][data-column-start="3"]');
    click('[data-testid=seat][data-row="9"][data-column="9"]');
    expect(
      q('[data-testid=seat][data-state=selected], [data-testid=couch][data-state=selected]').length,
    ).toBe(8);
  });
});
