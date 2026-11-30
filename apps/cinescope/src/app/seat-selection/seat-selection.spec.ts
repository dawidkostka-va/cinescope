import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { CinemaApi } from '../core/cinema-api';
import { Movie, Screening } from '../core/cinema.models';
import { Toast } from '../core/toast';
import { SeatSelection } from './seat-selection';

const movie: Movie = {
  id: 1,
  title: 'The Silent Harbor',
  genre: 'Drama',
  runtimeMinutes: 128,
  format: 'PL subtitles',
};

function screeningWith(occupiedSeats: string[]): Screening {
  return { id: 1, movieId: 1, date: '2026-09-15', time: '16:00', occupiedSeats };
}

describe('SeatSelection', () => {
  let fixture: ComponentFixture<SeatSelection>;
  let toast: { show: ReturnType<typeof vi.fn> };
  let router: Router;

  async function setUp(occupiedSeats: string[] = []): Promise<void> {
    sessionStorage.clear();
    toast = { show: vi.fn() };
    const api = {
      getScreening: () => of(screeningWith(occupiedSeats)),
      getMovie: () => of(movie),
    };
    await TestBed.configureTestingModule({
      imports: [SeatSelection],
      providers: [
        provideRouter([]),
        { provide: CinemaApi, useValue: api },
        { provide: Toast, useValue: toast },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: '1' })) },
        },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(SeatSelection);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const query = <T extends HTMLElement>(selector: string): T => {
    const found = el().querySelector<T>(selector);
    if (found === null) {
      throw new Error(`No element matches ${selector}`);
    }
    return found;
  };
  const seat = (row: number, column: number): HTMLButtonElement =>
    query<HTMLButtonElement>(`[data-testid="seat"][data-row="${row}"][data-column="${column}"]`);
  const couch = (row: number, start: number): HTMLButtonElement =>
    query<HTMLButtonElement>(
      `[data-testid="couch"][data-row="${row}"][data-column-start="${start}"]`,
    );
  const text = (testId: string): string =>
    el().querySelector(`[data-testid="${testId}"]`)?.textContent?.trim() ?? '';
  const rowLines = (): string[] =>
    Array.from(el().querySelectorAll('[data-testid="selected-seats-row"]')).map(
      (line) => line.textContent?.trim() ?? '',
    );

  it('selects and deselects a seat on click and updates the panel', async () => {
    await setUp();
    expect(seat(7, 12).dataset['state']).toBe('available');

    seat(7, 12).click();
    fixture.detectChanges();
    expect(seat(7, 12).dataset['state']).toBe('selected');
    expect(text('selected-seats-count')).toBe('Selected seats: 1');
    expect(rowLines()).toEqual(['Row 7: 12']);

    seat(7, 12).click();
    fixture.detectChanges();
    expect(seat(7, 12).dataset['state']).toBe('available');
    expect(text('selected-seats-count')).toBe('Selected seats: 0');
    expect(rowLines()).toEqual([]);
  });

  it('marks occupied seats and couches unavailable and ignores clicks on them', async () => {
    await setUp(['R3C7', 'R15C5']);
    expect(seat(3, 7).dataset['state']).toBe('unavailable');
    expect(seat(3, 7).disabled).toBe(true);
    expect(couch(15, 5).dataset['state']).toBe('unavailable');

    seat(3, 7).click();
    couch(15, 5).click();
    fixture.detectChanges();
    expect(text('selected-seats-count')).toBe('Selected seats: 0');
  });

  it('selects a couch as one unit counting as two seats', async () => {
    await setUp();
    couch(15, 1).click();
    fixture.detectChanges();
    expect(couch(15, 1).dataset['state']).toBe('selected');
    expect(text('selected-seats-count')).toBe('Selected seats: 2');
    expect(rowLines()).toEqual(['Row 15: 1-2']);
  });

  it('refuses a click past 10 seats, shows the toast and allows deselecting at the cap', async () => {
    await setUp();
    for (const column of [10, 11, 12, 13, 14]) {
      seat(1, column).click();
    }
    couch(15, 1).click();
    couch(15, 3).click();
    seat(7, 12).click();
    fixture.detectChanges();
    expect(text('selected-seats-count')).toBe('Selected seats: 10');
    expect(toast.show).not.toHaveBeenCalled();

    couch(15, 5).click();
    fixture.detectChanges();
    expect(toast.show).toHaveBeenCalledWith('Maximum 10 seats per booking');
    expect(text('selected-seats-count')).toBe('Selected seats: 10');
    expect(couch(15, 5).dataset['state']).toBe('available');

    seat(1, 10).click();
    fixture.detectChanges();
    expect(text('selected-seats-count')).toBe('Selected seats: 9');
  });

  it('renders the legend with the four states in order', async () => {
    await setUp();
    const items = Array.from(el().querySelectorAll('[data-testid="legend-item"]'));
    expect(items.map((item) => item.textContent?.trim())).toEqual([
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

  it('has the cancel and continue buttons, and continue does nothing without a seat', async () => {
    await setUp();
    const navigate = vi.spyOn(router, 'navigateByUrl');
    const continueButton = query<HTMLButtonElement>('[data-testid="continue-button"]');
    expect(continueButton.disabled).toBe(true);
    expect(el().querySelector('[data-testid="cancel-button"]')).not.toBeNull();

    seat(7, 12).click();
    fixture.detectChanges();
    expect(continueButton.disabled).toBe(false);
    continueButton.click();
    expect(navigate).toHaveBeenCalledWith('/screenings/1/summary');
  });

  it('cancel clears the booking and opens the movie list', async () => {
    await setUp();
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    seat(7, 12).click();
    fixture.detectChanges();
    expect(sessionStorage.getItem('cinescope.booking')).not.toBeNull();

    query<HTMLButtonElement>('[data-testid="cancel-button"]').click();
    expect(navigate).toHaveBeenCalledWith('/');
    expect(sessionStorage.getItem('cinescope.booking')).toBeNull();
  });

  it('keeps the selection when the same screening is opened again', async () => {
    await setUp();
    seat(7, 12).click();
    fixture.detectChanges();

    fixture.destroy();
    fixture = TestBed.createComponent(SeatSelection);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text('selected-seats-count')).toBe('Selected seats: 1');
    expect(rowLines()).toEqual(['Row 7: 12']);
  });
});
