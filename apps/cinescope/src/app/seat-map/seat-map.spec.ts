import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { BookingService } from '../core/booking.service';
import { ToastService } from '../core/toast.service';
import { SeatMap } from './seat-map';

const screening = {
  id: 1,
  movieId: 1,
  date: '2026-09-15',
  time: '16:00',
  occupiedSeats: ['R3C7', 'R1C10', 'R15C5', 'R15C6', 'R14C1'],
};

async function setup() {
  sessionStorage.clear();
  const toast = { show: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '1' })) } },
      { provide: ToastService, useValue: toast },
      { provide: Router, useValue: { navigateByUrl: vi.fn(), navigate: vi.fn() } },
    ],
  });
  const fixture = TestBed.createComponent(SeatMap);
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  http.expectOne('http://localhost:3000/screenings/1').flush(screening);
  http
    .expectOne('http://localhost:3000/movies/1')
    .flush({ id: 1, title: 'X', genre: 'G', runtimeMinutes: 1, format: 'PL dubbing' });
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const q = (sel: string) =>
    Array.from(root.querySelectorAll<HTMLElement>(`[data-testid="${sel}"]`));
  const cell = (row: number, column: number) =>
    root.querySelector<HTMLElement>(
      `[data-testid="seat"][data-row="${row}"][data-column="${column}"]`,
    )!;
  const couch = (row: number, start: number) =>
    root.querySelector<HTMLElement>(
      `[data-testid="couch"][data-row="${row}"][data-column-start="${start}"]`,
    )!;
  return { fixture, root, q, cell, couch, toast };
}

describe('SeatMap', () => {
  it('draws the auditorium geometry', async () => {
    const { q, root } = await setup();
    expect(q('seat-map-subtitle')[0].textContent).toBe('Show Date: Tuesday 15 Sep 16:00');
    expect(q('seat-row')).toHaveLength(15);
    expect(q('seat')).toHaveLength(296);
    expect(q('couch')).toHaveLength(12);
    expect(q('aisle')).toHaveLength(30);
    expect(q('row-label-left')).toHaveLength(15);
    expect(q('row-label-right')).toHaveLength(15);
    expect(root.querySelectorAll('[data-testid="seat"][data-row="1"]')).toHaveLength(20);
    expect(root.querySelectorAll('[data-testid="seat"][data-row="11"]')).toHaveLength(24);
    expect(root.querySelector('[data-testid="seat"][data-row="10"][data-column="4"]')).toBeNull();
    const row1 = root.querySelector('[data-testid="seat-row"][data-row="1"]')!;
    expect(
      Array.from(row1.querySelectorAll('[data-testid="seat"]')).map((s) => s.textContent)[0],
    ).toBe('5');
    expect(q('couch').map((c) => c.textContent)[11]).toBe('23-24');
  });

  it('computes seat states', async () => {
    const { cell, couch } = await setup();
    expect(cell(3, 7).dataset['state']).toBe('unavailable');
    expect(cell(1, 10).dataset['state']).toBe('unavailable');
    expect(cell(1, 11).dataset['state']).toBe('accessible');
    expect(cell(1, 9).dataset['state']).toBe('available');
    expect(couch(15, 5).dataset['state']).toBe('unavailable');
    expect(couch(15, 3).dataset['state']).toBe('available');
    expect(couch(14, 1)).toBeNull();
    expect(cell(14, 1).dataset['state']).toBe('unavailable');
  });

  it('selects, deselects, prices and caps the selection', async () => {
    const { fixture, q, cell, couch, toast } = await setup();
    const booking = TestBed.inject(BookingService);
    cell(7, 12).click();
    cell(7, 11).click();
    couch(15, 1).click();
    cell(3, 7).click();
    fixture.detectChanges();
    expect(cell(7, 12).dataset['state']).toBe('selected');
    expect(q('selected-seats-count')[0].textContent).toBe('Selected seats: 4');
    expect(q('selected-seats-row').map((r) => r.textContent)).toEqual([
      'Row 7: 11, 12',
      'Row 15: 1-2',
    ]);
    expect(booking.totalPrice()).toBe(32 + 32 + 89);
    expect(booking.booking()?.seats).toEqual(['R7C12', 'R7C11', 'R15C1', 'R15C2']);

    cell(7, 12).click();
    fixture.detectChanges();
    expect(cell(7, 12).dataset['state']).toBe('available');

    for (const c of [5, 6, 7, 8, 9, 10, 11]) cell(8, c).click();
    fixture.detectChanges();
    expect(booking.seatCount()).toBe(10);
    cell(9, 5).click();
    couch(15, 7).click();
    expect(toast.show).toHaveBeenCalledTimes(2);
    expect(toast.show).toHaveBeenCalledWith('Maximum 10 seats per booking');
    couch(15, 1).click();
    fixture.detectChanges();
    expect(booking.seatCount()).toBe(8);
  });
});
