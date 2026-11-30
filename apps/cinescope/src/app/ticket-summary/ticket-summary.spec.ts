import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import type { MockInstance } from 'vitest';
import { Observable, of, throwError } from 'rxjs';
import { CinemaApi } from '../core/cinema-api';
import { Movie, Screening } from '../core/cinema.models';
import { TicketSummary } from './ticket-summary';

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
  occupiedSeats: [],
};

/** Row 1 column 10 (25.00), row 7 column 12 (32.00) and row 15 couch 3-4 (89.00). */
const booking = {
  screeningId: 1,
  seats: [
    { row: 15, columnStart: 3, columnEnd: 4 },
    { row: 7, columnStart: 12, columnEnd: 12 },
    { row: 1, columnStart: 10, columnEnd: 10 },
  ],
};

describe('TicketSummary', () => {
  let fixture: ComponentFixture<TicketSummary>;
  let navigate: MockInstance;

  async function setUp(
    stored: unknown = booking,
    screeningOf: () => Observable<Screening> = () => of(screening),
  ): Promise<void> {
    sessionStorage.clear();
    sessionStorage.setItem('cinescope.booking', JSON.stringify(stored));
    const api = { getScreening: screeningOf, getMovie: () => of(movie) };
    await TestBed.configureTestingModule({
      imports: [TicketSummary],
      providers: [
        provideRouter([]),
        { provide: CinemaApi, useValue: api },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: '1' })) },
        },
      ],
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(TicketSummary);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const click = (testId: string): void =>
    el().querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)?.click();
  const text = (testId: string): string =>
    el().querySelector(`[data-testid="${testId}"]`)?.textContent?.trim() ?? '';
  const items = (): HTMLElement[] =>
    Array.from(el().querySelectorAll<HTMLElement>('[data-testid="summary-item"]'));
  const itemText = (item: HTMLElement, testId: string): string =>
    item.querySelector(`[data-testid="${testId}"]`)?.textContent?.trim() ?? '';

  it('shows the title, one item per seat and couch in row and column order, and the total', async () => {
    await setUp();
    expect(text('summary-title')).toBe('Your tickets');
    expect(items().map((item) => itemText(item, 'summary-item-seat'))).toEqual([
      '10',
      '12',
      'Couch 3-4',
    ]);

    const first = items()[0];
    expect(itemText(first, 'summary-item-title')).toBe('The Silent Harbor');
    expect(itemText(first, 'summary-item-datetime')).toBe('2026-09-15 16:00');
    expect(itemText(first, 'summary-item-row')).toBe('1');
    expect(itemText(first, 'summary-item-price')).toBe('25.00 PLN');
    expect(itemText(items()[2], 'summary-item-price')).toBe('89.00 PLN');
    expect(text('summary-total')).toBe('Total: 146.00 PLN');
  });

  it('removes an item and updates the total', async () => {
    await setUp();
    items()[2]
      .querySelector<HTMLButtonElement>('[data-testid="summary-item-remove-button"]')
      ?.click();
    fixture.detectChanges();
    expect(items().map((item) => itemText(item, 'summary-item-seat'))).toEqual(['10', '12']);
    expect(text('summary-total')).toBe('Total: 57.00 PLN');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('opens the seat map when the last item is removed', async () => {
    await setUp({ screeningId: 1, seats: [{ row: 7, columnStart: 12, columnEnd: 12 }] });
    items()[0]
      .querySelector<HTMLButtonElement>('[data-testid="summary-item-remove-button"]')
      ?.click();
    expect(navigate).toHaveBeenCalledWith('/screenings/1/seats');
  });

  it('goes back to the seat map and on to checkout', async () => {
    await setUp();
    click('back-button');
    expect(navigate).toHaveBeenLastCalledWith('/screenings/1/seats');
    click('confirm-button');
    expect(navigate).toHaveBeenLastCalledWith('/screenings/1/checkout');
  });

  it('redirects to the movie list when the screening cannot be loaded', async () => {
    await setUp(booking, () => throwError(() => new Error('404')));
    expect(navigate).toHaveBeenCalledWith('/');
  });
});
