import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { BookingStore } from '../booking';
import { API_BASE_URL } from '../cinema-api';
import { Movie, Screening } from '../models';
import { ToastService } from '../toast';
import { SeatMap } from './seat-map';

const movie: Movie = { id: 2, title: 'Paws & Claws', genre: 'Animation', runtimeMinutes: 96, format: 'PL dubbing' };

const screening: Screening = {
  id: 10,
  movieId: 2,
  date: '2026-09-15',
  time: '16:00',
  occupiedSeats: ['R3C7', 'R15C6'],
};

describe('SeatMap', () => {
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [SeatMap],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useFactory: () => ({ paramMap: of(convertToParamMap({ id: '10' })) }),
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  function setup() {
    const fixture = TestBed.createComponent(SeatMap);
    fixture.detectChanges();
    return fixture;
  }

  function respond() {
    http.expectOne(`${API_BASE_URL}/screenings/10`).flush(screening);
    http.expectOne(`${API_BASE_URL}/movies/2`).flush(movie);
    TestBed.flushEffects();
  }

  function byTestId(root: HTMLElement, id: string): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
  }

  it('shows the title, the show date, the seat limit and the SCREEN bar', () => {
    const fixture = setup();
    respond();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    expect(byTestId(el, 'seat-map-title')[0].textContent?.trim()).toBe('Choose your seats');
    expect(byTestId(el, 'seat-map-subtitle')[0].textContent?.trim()).toBe('Show Date: Tuesday 15 Sep 16:00');
    expect(byTestId(el, 'seat-limit-info')[0].textContent?.trim()).toBe(
      'You can reserve up to 10 seats per reservation',
    );
    expect(byTestId(el, 'screen-indicator')[0].textContent?.trim()).toBe('SCREEN');
  });

  it('renders 15 rows with row labels on both edges and two aisles in each row', () => {
    const fixture = setup();
    respond();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    const rows = byTestId(el, 'seat-row');
    expect(rows.map((row) => row.dataset['row'])).toEqual(Array.from({ length: 15 }, (_, i) => `${i + 1}`));
    expect(byTestId(el, 'row-label-left').map((label) => label.textContent?.trim())).toEqual(
      Array.from({ length: 15 }, (_, i) => `${i + 1}`),
    );
    expect(byTestId(el, 'row-label-right').map((label) => label.textContent?.trim())).toEqual(
      Array.from({ length: 15 }, (_, i) => `${i + 1}`),
    );
    expect(byTestId(el, 'aisle').length).toBe(30);
    expect(byTestId(el, 'aisle').every((aisle) => aisle.textContent === '')).toBe(true);
  });

  it('renders seats with their column number, state and colour-carrying data-state', () => {
    const fixture = setup();
    respond();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    const seats = byTestId(el, 'seat');
    expect(seats.length).toBe(200 + 96);

    const occupied = seats.find((seat) => seat.dataset['row'] === '3' && seat.dataset['column'] === '7');
    expect(occupied?.dataset['state']).toBe('unavailable');
    expect(occupied?.textContent?.trim()).toBe('7');

    const accessible = seats.find((seat) => seat.dataset['row'] === '1' && seat.dataset['column'] === '12');
    expect(accessible?.dataset['state']).toBe('accessible');

    const regular = seats.find((seat) => seat.dataset['row'] === '7' && seat.dataset['column'] === '12');
    expect(regular?.dataset['state']).toBe('available');
  });

  it('renders 12 couches in row 15, one of them unavailable because one of its seats is occupied', () => {
    const fixture = setup();
    respond();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    const couches = byTestId(el, 'couch');
    expect(couches.length).toBe(12);
    expect(couches.every((couch) => couch.dataset['row'] === '15')).toBe(true);
    expect(couches.map((couch) => couch.textContent?.trim())).toEqual([
      '1-2', '3-4', '5-6', '7-8', '9-10', '11-12', '13-14', '15-16', '17-18', '19-20', '21-22', '23-24',
    ]);

    // R15C6 is occupied, so the couch over columns 5-6 is unavailable; its neighbour is not.
    const withOccupiedSeat = couches.find((couch) => couch.dataset['columnStart'] === '5');
    expect(withOccupiedSeat?.dataset['columnEnd']).toBe('6');
    expect(withOccupiedSeat?.dataset['state']).toBe('unavailable');
    const neighbour = couches.find((couch) => couch.dataset['columnStart'] === '7');
    expect(neighbour?.dataset['state']).toBe('available');
  });

  it('redirects to the movie list when the screening cannot be loaded', () => {
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = setup();

    http
      .expectOne(`${API_BASE_URL}/screenings/10`)
      .flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith('/');
    expect(byTestId(fixture.nativeElement, 'seat-map-title').length).toBe(0);
  });

  function seatElement(el: HTMLElement, row: number, column: number): HTMLElement {
    return byTestId(el, 'seat').find(
      (seat) => seat.dataset['row'] === `${row}` && seat.dataset['column'] === `${column}`,
    ) as HTMLElement;
  }

  it('lists the four states in the legend with their state attributes', () => {
    const fixture = setup();
    respond();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    const items = byTestId(el, 'legend-item');
    expect(items.map((item) => item.textContent?.trim())).toEqual(['Available', 'Selected', 'Unavailable', 'Accessible']);
    expect(items.map((item) => item.dataset['state'])).toEqual(['available', 'selected', 'unavailable', 'accessible']);
  });

  it('selects and deselects a seat on click and lists it in the selected-seats panel', () => {
    const fixture = setup();
    respond();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    seatElement(el, 7, 12).click();
    fixture.detectChanges();
    expect(seatElement(el, 7, 12).dataset['state']).toBe('selected');
    expect(byTestId(el, 'selected-seats-count')[0].textContent?.trim()).toBe('Selected seats: 1');
    expect(byTestId(el, 'selected-seats-row').map((line) => line.textContent?.trim())).toEqual(['Row 7: 12']);

    seatElement(el, 7, 12).click();
    fixture.detectChanges();
    expect(seatElement(el, 7, 12).dataset['state']).toBe('available');
    expect(byTestId(el, 'selected-seats-count')[0].textContent?.trim()).toBe('Selected seats: 0');
    expect(byTestId(el, 'selected-seats-row').length).toBe(0);
  });

  it('ignores clicks on unavailable seats', () => {
    const fixture = setup();
    respond();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    seatElement(el, 3, 7).click();
    fixture.detectChanges();
    expect(seatElement(el, 3, 7).dataset['state']).toBe('unavailable');
    expect(byTestId(el, 'selected-seats-count')[0].textContent?.trim()).toBe('Selected seats: 0');
  });

  it('selects a couch as one unit and counts it as two seats', () => {
    const fixture = setup();
    respond();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    const couch = byTestId(el, 'couch').find((c) => c.dataset['columnStart'] === '1') as HTMLElement;
    couch.click();
    fixture.detectChanges();
    expect(couch.dataset['state']).toBe('selected');
    expect(byTestId(el, 'selected-seats-count')[0].textContent?.trim()).toBe('Selected seats: 2');
    expect(byTestId(el, 'selected-seats-row').map((line) => line.textContent?.trim())).toEqual(['Row 15: 1-2']);
  });

  it('shows a toast and ignores the click when the cap of 10 seats would be exceeded', () => {
    const fixture = setup();
    respond();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const toast = TestBed.inject(ToastService);
    const show = vi.spyOn(toast, 'show');

    for (let column = 5; column < 15; column++) {
      seatElement(el, 6, column).click();
    }
    fixture.detectChanges();
    expect(byTestId(el, 'selected-seats-count')[0].textContent?.trim()).toBe('Selected seats: 10');
    expect(show).not.toHaveBeenCalled();

    seatElement(el, 6, 20).click();
    fixture.detectChanges();
    expect(show).toHaveBeenCalledWith('Maximum 10 seats per booking');
    expect(byTestId(el, 'selected-seats-count')[0].textContent?.trim()).toBe('Selected seats: 10');

    seatElement(el, 6, 5).click();
    fixture.detectChanges();
    expect(byTestId(el, 'selected-seats-count')[0].textContent?.trim()).toBe('Selected seats: 9');
  });

  it('disables Continue without a selection and clears the selection on Cancel', () => {
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = setup();
    respond();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const continueButton = byTestId(el, 'continue-button')[0] as HTMLButtonElement;

    expect(continueButton.disabled).toBe(true);
    seatElement(el, 7, 12).click();
    fixture.detectChanges();
    expect(continueButton.disabled).toBe(false);

    (byTestId(el, 'cancel-button')[0] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(navigate).toHaveBeenCalledWith('/');
    expect(byTestId(el, 'selected-seats-count')[0].textContent?.trim()).toBe('Selected seats: 0');
  });

  it('redirects to the movie list when the movie cannot be loaded', () => {
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = setup();

    http.expectOne(`${API_BASE_URL}/screenings/10`).flush(screening);
    http.expectOne(`${API_BASE_URL}/movies/2`).error(new ErrorEvent('network'));
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('stores the selection in the booking and restores it when the seat map is opened again', () => {
    const fixture = setup();
    respond();
    fixture.detectChanges();
    seatElement(fixture.nativeElement, 7, 12).click();
    fixture.detectChanges();
    expect(TestBed.inject(BookingStore).read()).toEqual({ screeningId: 10, seats: ['R7C12'] });

    fixture.destroy();
    const reopened = setup();
    respond();
    reopened.detectChanges();
    const el: HTMLElement = reopened.nativeElement;
    expect(seatElement(el, 7, 12).dataset['state']).toBe('selected');
    expect(byTestId(el, 'selected-seats-count')[0].textContent?.trim()).toBe('Selected seats: 1');
  });

  it('clears the booking on Cancel', () => {
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = setup();
    respond();
    fixture.detectChanges();
    seatElement(fixture.nativeElement, 7, 12).click();
    (byTestId(fixture.nativeElement, 'cancel-button')[0] as HTMLButtonElement).click();

    expect(TestBed.inject(BookingStore).read()).toBeNull();
  });
});
