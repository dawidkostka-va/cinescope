import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { Movie, Screening } from '../cinema-api';
import { SeatMap } from './seat-map';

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
  occupiedSeats: ['R3C7', 'R15C5', 'R15C6'],
};

describe('SeatMap', () => {
  let fixture: ComponentFixture<SeatMap>;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    // The booking lives in sessionStorage, so every test starts without one.
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [SeatMap],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useFactory: () =>
            ({ paramMap: of(convertToParamMap({ id: '1' })) }) as unknown as ActivatedRoute,
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(SeatMap);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  /** Lets the resource's promises settle, then re-renders. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  function respondWithScreening(): void {
    http.expectOne('http://localhost:3000/screenings/1').flush(screening);
  }

  async function respondWithMovie(): Promise<void> {
    await settle();
    http.expectOne('http://localhost:3000/movies/1').flush(movie);
    await settle();
  }

  const query = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);
  const queryAll = (testId: string): HTMLElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll(`[data-testid="${testId}"]`));

  it('shows the title, the show date, the seat limit and the SCREEN bar', async () => {
    respondWithScreening();
    await respondWithMovie();

    expect(query('seat-map-title')?.textContent).toBe('Choose your seats');
    expect(query('seat-map-subtitle')?.textContent).toBe('Show Date: Tuesday 15 Sep 16:00');
    expect(query('seat-limit-info')?.textContent).toBe(
      'You can reserve up to 10 seats per reservation',
    );
    expect(query('screen-indicator')?.textContent).toBe('SCREEN');
  });

  it('renders 15 rows with row labels on both edges', async () => {
    respondWithScreening();
    await respondWithMovie();

    const rows = queryAll('seat-row');
    expect(rows.map((row) => row.getAttribute('data-row'))).toEqual(
      Array.from({ length: 15 }, (_, i) => `${i + 1}`),
    );
    expect(queryAll('row-label-left').map((label) => label.textContent)).toEqual(
      Array.from({ length: 15 }, (_, i) => `${i + 1}`),
    );
    expect(queryAll('row-label-right').map((label) => label.textContent)).toEqual(
      Array.from({ length: 15 }, (_, i) => `${i + 1}`),
    );
  });

  it('renders 308 selectable elements, 2 aisles per row and 12 couches', async () => {
    respondWithScreening();
    await respondWithMovie();

    expect(queryAll('seat').length + queryAll('couch').length).toBe(308);
    expect(queryAll('couch')).toHaveLength(12);
    expect(queryAll('aisle')).toHaveLength(30);
  });

  it('marks occupied seats and couches unavailable and accessible seats as accessible', async () => {
    respondWithScreening();
    await respondWithMovie();

    const seatState = (row: string, column: string) =>
      queryAll('seat').find(
        (seat) => seat.dataset['row'] === row && seat.dataset['column'] === column,
      )?.dataset['state'];
    expect(seatState('3', '7')).toBe('unavailable');
    expect(seatState('1', '10')).toBe('accessible');
    expect(seatState('1', '9')).toBe('available');

    const couches = queryAll('couch');
    expect(couches.find((couch) => couch.dataset['columnStart'] === '5')?.dataset['state']).toBe(
      'unavailable',
    );
    expect(couches.find((couch) => couch.dataset['columnStart'] === '1')?.textContent).toBe('1-2');
    expect(couches.every((couch) => couch.dataset['state'] !== 'accessible')).toBe(true);
  });

  it('redirects to the list when the screening cannot be loaded', async () => {
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    http
      .expectOne('http://localhost:3000/screenings/1')
      .flush({}, { status: 404, statusText: 'Not Found' });
    await settle();
    expect(navigate).toHaveBeenCalledWith('/');
  });

  describe('selection', () => {
    const find = (testId: string, attributes: Record<string, string>): HTMLElement => {
      const match = queryAll(testId).find((element) =>
        Object.entries(attributes).every(([name, value]) => element.dataset[name] === value),
      );
      if (!match) {
        throw new Error(`no ${testId} matching ${JSON.stringify(attributes)}`);
      }
      return match;
    };
    const seat = (row: number, column: number) =>
      find('seat', { row: `${row}`, column: `${column}` });
    const couch = (row: number, start: number) =>
      find('couch', { row: `${row}`, columnStart: `${start}` });
    const click = (element: HTMLElement) => {
      element.click();
      fixture.detectChanges();
    };
    const count = () => query('selected-seats-count')?.textContent;
    const rowLines = () => queryAll('selected-seats-row').map((line) => line.textContent);
    const toastText = () => document.querySelector('[data-testid="toast"]')?.textContent ?? null;

    beforeEach(async () => {
      respondWithScreening();
      await respondWithMovie();
    });

    it('selects a seat on click and deselects it on the next click', () => {
      click(seat(1, 9));
      expect(seat(1, 9).dataset['state']).toBe('selected');
      expect(count()).toBe('Selected seats: 1');
      expect(rowLines()).toEqual(['Row 1: 9']);

      click(seat(1, 9));
      expect(seat(1, 9).dataset['state']).toBe('available');
      expect(count()).toBe('Selected seats: 0');
      expect(rowLines()).toEqual([]);
    });

    it('selects a selected accessible seat as selected and ignores unavailable seats', () => {
      click(seat(1, 10));
      expect(seat(1, 10).dataset['state']).toBe('selected');

      click(seat(3, 7));
      expect(seat(3, 7).dataset['state']).toBe('unavailable');
      expect(count()).toBe('Selected seats: 1');
    });

    it('selects a couch as one unit, counted as two seats', () => {
      click(couch(15, 1));
      expect(couch(15, 1).dataset['state']).toBe('selected');
      expect(count()).toBe('Selected seats: 2');
      expect(rowLines()).toEqual(['Row 15: 1-2']);

      click(couch(15, 1));
      expect(couch(15, 1).dataset['state']).toBe('available');
    });

    it('ignores a couch with an occupied seat', () => {
      click(couch(15, 5));
      expect(couch(15, 5).dataset['state']).toBe('unavailable');
      expect(count()).toBe('Selected seats: 0');
    });

    it('caps the selection at 10 seats and shows a toast when a click would exceed it', () => {
      for (let column = 5; column <= 13; column++) {
        click(seat(2, column));
      }
      click(couch(15, 1));
      expect(count()).toBe('Selected seats: 9');
      expect(couch(15, 1).dataset['state']).toBe('available');
      expect(toastText()).toBe('Maximum 10 seats per booking');

      click(seat(2, 14));
      expect(count()).toBe('Selected seats: 10');

      click(seat(2, 15));
      expect(seat(2, 15).dataset['state']).toBe('available');
      expect(count()).toBe('Selected seats: 10');

      click(seat(2, 5));
      expect(count()).toBe('Selected seats: 9');
    });

    it('lists the selection by row in ascending order', () => {
      click(couch(15, 3));
      click(seat(7, 12));
      click(seat(7, 11));
      expect(rowLines()).toEqual(['Row 7: 11, 12', 'Row 15: 3-4']);
      expect(count()).toBe('Selected seats: 4');
    });

    it('keeps the selection in the booking in sessionStorage', () => {
      click(seat(1, 9));
      click(couch(15, 1));
      expect(JSON.parse(sessionStorage.getItem('cinescope.booking') ?? 'null')).toEqual({
        screeningId: 1,
        seats: ['R1C9', 'R15C1', 'R15C2'],
      });
    });

    it('shows the selection of the booking in progress for the same screening', async () => {
      sessionStorage.setItem(
        'cinescope.booking',
        JSON.stringify({ screeningId: 1, seats: ['R7C12'] }),
      );
      fixture.destroy();
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [SeatMap],
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          provideRouter([]),
          {
            provide: ActivatedRoute,
            useFactory: () =>
              ({ paramMap: of(convertToParamMap({ id: '1' })) }) as unknown as ActivatedRoute,
          },
        ],
      }).compileComponents();
      http = TestBed.inject(HttpTestingController);
      fixture = TestBed.createComponent(SeatMap);
      fixture.detectChanges();
      respondWithScreening();
      await respondWithMovie();

      expect(count()).toBe('Selected seats: 1');
      expect(rowLines()).toEqual(['Row 7: 12']);
    });

    it('Cancel clears the booking and opens the list', async () => {
      const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
      click(seat(1, 9));
      click(query('cancel-button') as HTMLElement);

      expect(sessionStorage.getItem('cinescope.booking')).toBeNull();
      expect(count()).toBe('Selected seats: 0');
      expect(navigate).toHaveBeenCalledWith('/');
    });

    it('Continue opens the summary only with at least one seat selected', () => {
      const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
      const continueButton = () => query('continue-button') as HTMLButtonElement;
      expect(continueButton().disabled).toBe(true);
      click(seat(1, 9));
      expect(continueButton().disabled).toBe(false);
      click(continueButton());
      expect(navigate).toHaveBeenCalledWith(['/screenings', '1', 'summary']);
    });
  });
});
