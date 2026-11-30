import { provideHttpClient, withFetch } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from '../app.routes';
import { API_BASE_URL } from '../core/api.service';
import { BookingService } from '../core/booking';
import { Movie, Screening } from '../core/models';
import { ToastService } from '../core/toast';

const movie: Movie = {
  id: 1,
  title: 'The Silent Harbor',
  genre: 'Drama',
  runtimeMinutes: 128,
  format: 'PL subtitles',
};

const screening: Screening = {
  id: 1,
  movieId: 1,
  date: '2026-09-15',
  time: '16:00',
  occupiedSeats: ['R3C7', 'R3C8', 'R3C9', 'R6C12', 'R6C13', 'R11C21', 'R11C22', 'R15C5', 'R15C6'],
};

describe('SeatSelection', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;
  let router: Router;

  function configureTestBed(): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        provideNativeDateAdapter(),
        provideHttpClient(withFetch()),
        provideHttpClientTesting(),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  }

  beforeEach(() => {
    sessionStorage.clear();
    configureTestBed();
  });

  afterEach(() => httpMock.verify());

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }

  async function open(url: string): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    await settle();
  }

  function all(testId: string): HTMLElement[] {
    return Array.from(
      (harness.fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        `[data-testid="${testId}"]`,
      ),
    );
  }

  function el(testId: string): HTMLElement | null {
    return all(testId)[0] ?? null;
  }

  function flushScreening(data: Screening = screening): void {
    httpMock.expectOne(`${API_BASE_URL}/screenings/${data.id}`).flush(data);
    httpMock.expectOne(`${API_BASE_URL}/movies/${data.movieId}`).flush(movie);
  }

  function rowElements(row: number, testId: string): HTMLElement[] {
    return all(testId).filter((node) => node.getAttribute('data-row') === String(row));
  }

  it('shows the title, the show date and the seat limit', async () => {
    await open('/screenings/1/seats');
    flushScreening();
    await settle();

    expect(el('seat-map-title')?.textContent).toBe('Choose your seats');
    expect(el('seat-map-subtitle')?.textContent).toBe('Show Date: Tuesday 15 Sep 16:00');
    expect(el('seat-limit-info')?.textContent).toBe(
      'You can reserve up to 10 seats per reservation',
    );
    expect(el('screen-indicator')?.textContent).toBe('SCREEN');
    expect(el('seat-map')?.contains(el('seat-row'))).toBe(true);
  });

  it('renders 15 rows, with row labels on both edges and two aisles per row', async () => {
    await open('/screenings/1/seats');
    flushScreening();
    await settle();

    const rows = all('seat-row');
    expect(rows.map((r) => r.getAttribute('data-row'))).toEqual(
      Array.from({ length: 15 }, (_, i) => String(i + 1)),
    );
    expect(all('row-label-left').map((n) => n.textContent)).toEqual(
      Array.from({ length: 15 }, (_, i) => String(i + 1)),
    );
    expect(all('row-label-right').map((n) => n.textContent)).toEqual(
      Array.from({ length: 15 }, (_, i) => String(i + 1)),
    );
    expect(all('aisle').length).toBe(30);
    expect(all('aisle').every((n) => n.textContent === '')).toBe(true);
    for (let row = 1; row <= 15; row++) {
      expect(rowElements(row, 'aisle').length).toBe(2);
    }
  });

  it('renders seats and couches with the expected counts and column numbers', async () => {
    await open('/screenings/1/seats');
    flushScreening();
    await settle();

    expect(all('seat').length).toBe(296);
    expect(all('couch').length).toBe(12);
    expect(rowElements(1, 'seat').map((n) => n.getAttribute('data-column'))).toEqual(
      Array.from({ length: 20 }, (_, i) => String(i + 5)),
    );
    expect(rowElements(11, 'seat').length).toBe(24);
    expect(rowElements(15, 'seat').length).toBe(0);

    const seat = rowElements(7, 'seat').find((n) => n.getAttribute('data-column') === '12');
    expect(seat?.textContent).toBe('12');
    expect(seat?.getAttribute('data-state')).toBe('available');
    expect(seat?.closest('[data-testid="seat-row"]')?.getAttribute('data-row')).toBe('7');
  });

  it('renders row 1 columns 10 to 15 as accessible seats', async () => {
    await open('/screenings/1/seats');
    flushScreening();
    await settle();

    const accessible = rowElements(1, 'seat').filter(
      (n) => n.getAttribute('data-state') === 'accessible',
    );
    expect(accessible.map((n) => n.getAttribute('data-column'))).toEqual([
      '10',
      '11',
      '12',
      '13',
      '14',
      '15',
    ]);
  });

  it('renders 12 couches in row 15 with their column ranges and text', async () => {
    await open('/screenings/1/seats');
    flushScreening();
    await settle();

    const couches = rowElements(15, 'couch');
    expect(couches.map((c) => c.textContent)).toEqual(
      Array.from({ length: 12 }, (_, i) => `${i * 2 + 1}-${i * 2 + 2}`),
    );
    expect(couches[0].getAttribute('data-column-start')).toBe('1');
    expect(couches[0].getAttribute('data-column-end')).toBe('2');
    expect(
      couches.map((c) => c.getAttribute('data-state')).filter((s) => s === 'accessible'),
    ).toEqual([]);
  });

  it('marks occupied seats and couches as unavailable', async () => {
    await open('/screenings/1/seats');
    flushScreening();
    await settle();

    const state = (testId: string, row: number, column: string) =>
      rowElements(row, testId)
        .find(
          (n) =>
            n.getAttribute('data-column') === column ||
            n.getAttribute('data-column-start') === column,
        )
        ?.getAttribute('data-state');

    expect(state('seat', 3, '7')).toBe('unavailable');
    expect(state('seat', 3, '8')).toBe('unavailable');
    expect(state('seat', 3, '10')).toBe('available');
    expect(state('couch', 15, '5')).toBe('unavailable');
    expect(state('couch', 15, '3')).toBe('available');
  });

  it('redirects to / when the screening cannot be loaded', async () => {
    await open('/screenings/99/seats');
    httpMock
      .expectOne(`${API_BASE_URL}/screenings/99`)
      .flush({}, { status: 404, statusText: 'Not Found' });
    await settle();

    expect(router.url).toBe('/');
    // The movie list that opens on `/` issues its own requests.
    httpMock.match(() => true).forEach((request) => request.flush([]));
  });

  describe('selection', () => {
    let toast: ToastService;

    beforeEach(() => {
      toast = TestBed.inject(ToastService);
      vi.spyOn(toast, 'show');
    });

    function unit(testId: 'seat' | 'couch', row: number, column: number): HTMLElement {
      const attr = testId === 'couch' ? 'data-column-start' : 'data-column';
      const found = rowElements(row, testId).find(
        (node) => node.getAttribute(attr) === String(column),
      );
      if (!found) {
        throw new Error(`no ${testId} at row ${row} column ${column}`);
      }
      return found;
    }

    function click(element: HTMLElement): void {
      element.click();
      harness.fixture.detectChanges();
    }

    function state(element: HTMLElement): string | null {
      return element.getAttribute('data-state');
    }

    async function openSeatMap(): Promise<void> {
      await open('/screenings/1/seats');
      flushScreening();
      await settle();
    }

    it('selects a seat on click and deselects it on the next click', async () => {
      await openSeatMap();

      click(unit('seat', 7, 12));
      expect(state(unit('seat', 7, 12))).toBe('selected');
      expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 1');

      click(unit('seat', 7, 12));
      expect(state(unit('seat', 7, 12))).toBe('available');
      expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 0');
    });

    it('selects an accessible seat and reports it as selected', async () => {
      await openSeatMap();

      click(unit('seat', 1, 10));
      expect(state(unit('seat', 1, 10))).toBe('selected');
      expect(state(unit('seat', 1, 11))).toBe('accessible');
    });

    it('ignores clicks on unavailable seats and couches', async () => {
      await openSeatMap();

      click(unit('seat', 3, 7));
      click(unit('couch', 15, 5));
      expect(state(unit('seat', 3, 7))).toBe('unavailable');
      expect(state(unit('couch', 15, 5))).toBe('unavailable');
      expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 0');
      expect(toast.show).not.toHaveBeenCalled();
    });

    it('selects a couch as one unit counting as two seats', async () => {
      await openSeatMap();

      click(unit('couch', 15, 1));
      expect(state(unit('couch', 15, 1))).toBe('selected');
      expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 2');
      expect(rowElements(15, 'selected-seats-row').map((n) => n.textContent)).toEqual([
        'Row 15: 1-2',
      ]);
    });

    it('lists the selection by row in the panel', async () => {
      await openSeatMap();

      click(unit('seat', 7, 12));
      click(unit('seat', 7, 11));
      click(unit('seat', 2, 9));
      expect(all('selected-seats-row').map((n) => n.textContent)).toEqual([
        'Row 2: 9',
        'Row 7: 11, 12',
      ]);
      expect(all('selected-seats-row').map((n) => n.getAttribute('data-row'))).toEqual(['2', '7']);
    });

    it('caps the selection at 10 seats and shows a toast for the click over the cap', async () => {
      await openSeatMap();

      for (let column = 1; column <= 10; column++) {
        click(unit('seat', 11, column));
      }
      expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 10');
      expect(toast.show).not.toHaveBeenCalled();

      click(unit('seat', 11, 11));
      expect(toast.show).toHaveBeenCalledWith('Maximum 10 seats per booking');
      expect(state(unit('seat', 11, 11))).toBe('available');
      expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 10');
    });

    it('refuses a couch that would exceed the cap', async () => {
      await openSeatMap();

      for (let column = 1; column <= 9; column++) {
        click(unit('seat', 11, column));
      }
      click(unit('couch', 15, 1));
      expect(toast.show).toHaveBeenCalledWith('Maximum 10 seats per booking');
      expect(state(unit('couch', 15, 1))).toBe('available');
    });

    it('lets selected seats and couches be deselected at the cap', async () => {
      await openSeatMap();

      for (let column = 1; column <= 10; column++) {
        click(unit('seat', 11, column));
      }
      click(unit('seat', 11, 10));
      expect(toast.show).not.toHaveBeenCalled();
      expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 9');
    });

    it('shows the limit toast on the page', async () => {
      await openSeatMap();
      for (let column = 1; column <= 10; column++) {
        click(unit('seat', 11, column));
      }
      click(unit('seat', 11, 11));
      await settle();

      expect(document.querySelector('[data-testid="toast"]')?.textContent).toBe(
        'Maximum 10 seats per booking',
      );
    });

    it('paints each state with its colour', async () => {
      await openSeatMap();
      const background = (element: HTMLElement) => getComputedStyle(element).backgroundColor;

      // #2E7D32, #C62828, #1565C0
      expect(background(unit('seat', 7, 12))).toBe('rgb(46, 125, 50)');
      expect(background(unit('seat', 3, 7))).toBe('rgb(198, 40, 40)');
      expect(background(unit('seat', 1, 11))).toBe('rgb(21, 101, 192)');
      expect(background(unit('couch', 15, 1))).toBe('rgb(46, 125, 50)');

      click(unit('seat', 7, 12));
      // #F9A825
      expect(background(unit('seat', 7, 12))).toBe('rgb(249, 168, 37)');
      click(unit('seat', 1, 11));
      expect(background(unit('seat', 1, 11))).toBe('rgb(249, 168, 37)');
      click(unit('couch', 15, 1));
      expect(background(unit('couch', 15, 1))).toBe('rgb(249, 168, 37)');
    });

    it('renders the legend with the four states', async () => {
      await openSeatMap();

      const items = all('legend-item');
      expect(items.map((item) => item.textContent)).toEqual([
        'Available',
        'Selected',
        'Unavailable',
        'Accessible',
      ]);
      expect(items.map((item) => item.getAttribute('data-state'))).toEqual([
        'available',
        'selected',
        'unavailable',
        'accessible',
      ]);
    });

    it('clears the selection when the screening changes', async () => {
      await openSeatMap();
      click(unit('seat', 7, 12));

      await harness.navigateByUrl('/screenings/2/seats');
      flushScreening({ ...screening, id: 2 });
      await settle();

      expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 0');
    });
  });

  describe('booking', () => {
    let bookings: BookingService;

    beforeEach(() => {
      bookings = TestBed.inject(BookingService);
      bookings.clear();
    });

    afterEach(() => bookings.clear());

    function unit(row: number, column: number): HTMLElement {
      const found = rowElements(row, 'seat').find(
        (node) => node.getAttribute('data-column') === String(column),
      );
      if (!found) {
        throw new Error(`no seat at row ${row} column ${column}`);
      }
      return found;
    }

    async function openSeatMap(data: Screening = screening): Promise<void> {
      await open(`/screenings/${data.id}/seats`);
      flushScreening(data);
      await settle();
    }

    it('stores the selection in sessionStorage as it changes', async () => {
      await openSeatMap();

      unit(7, 12).click();
      harness.fixture.detectChanges();
      expect(bookings.current()).toEqual({ screeningId: 1, seats: ['R7C12'] });

      unit(7, 12).click();
      harness.fixture.detectChanges();
      expect(bookings.current()).toEqual({ screeningId: 1, seats: [] });
    });

    it('resumes the booking in progress for the same screening after a reload', async () => {
      bookings.save({ screeningId: 1, seats: ['R7C12', 'R15C1', 'R15C2'] });
      await openSeatMap();

      expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 3');
      expect(all('selected-seats-row').map((n) => n.textContent)).toEqual([
        'Row 7: 12',
        'Row 15: 1-2',
      ]);
    });

    it('replaces a booking for another screening with an empty one', async () => {
      bookings.save({ screeningId: 2, seats: ['R7C12'] });
      await openSeatMap();

      expect(el('selected-seats-count')?.textContent).toBe('Selected seats: 0');
      expect(bookings.current()).toEqual({ screeningId: 1, seats: [] });
    });

    it('Cancel clears the booking and opens /', async () => {
      await openSeatMap();
      unit(7, 12).click();
      harness.fixture.detectChanges();

      el('cancel-button')?.click();
      await settle();

      expect(bookings.current()).toBeNull();
      expect(router.url).toBe('/');
      httpMock.match(() => true).forEach((request) => request.flush([]));
    });

    it('Continue opens the summary once a seat is selected', async () => {
      await openSeatMap();
      expect(el('continue-button')?.hasAttribute('disabled')).toBe(true);

      unit(7, 12).click();
      harness.fixture.detectChanges();
      el('continue-button')?.click();
      await settle();

      expect(router.url).toBe('/screenings/1/summary');
      flushScreening();
      await settle();
    });
  });
});
