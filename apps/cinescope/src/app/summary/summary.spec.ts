import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { Movie, Screening } from '../cinema-api';
import { Summary } from './summary';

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

describe('Summary', () => {
  let fixture: ComponentFixture<Summary>;
  let http: HttpTestingController;
  let router: Router;

  /** Renders the summary for screening 1 with the given seats in the booking in progress. */
  async function render(seats: string[]): Promise<void> {
    sessionStorage.setItem('cinescope.booking', JSON.stringify({ screeningId: 1, seats }));
    fixture = TestBed.createComponent(Summary);
    fixture.detectChanges();
    http.expectOne('http://localhost:3000/screenings/1').flush(screening);
    await settle();
    http.expectOne('http://localhost:3000/movies/1').flush(movie);
    await settle();
  }

  /** Lets the resource's promises settle, then re-renders. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  const query = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);
  const queryAll = (testId: string): HTMLElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll(`[data-testid="${testId}"]`));
  const click = (element: HTMLElement) => {
    element.click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Summary],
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
  });

  afterEach(() => http.verify());

  it('shows the title and one item per seat and couch, ordered by row and column', async () => {
    await render(['R15C1', 'R15C2', 'R7C12', 'R1C10']);

    expect(query('summary-title')?.textContent).toBe('Your tickets');
    const items = queryAll('summary-item');
    expect(items).toHaveLength(3);
    const field = (item: HTMLElement, testId: string) =>
      item.querySelector(`[data-testid="${testId}"]`)?.textContent;

    expect(items.map((item) => field(item, 'summary-item-row'))).toEqual(['1', '7', '15']);
    expect(items.map((item) => field(item, 'summary-item-seat'))).toEqual(['10', '12', 'Couch 1-2']);
    expect(items.map((item) => field(item, 'summary-item-price'))).toEqual([
      '25.00 PLN',
      '32.00 PLN',
      '89.00 PLN',
    ]);
    expect(items.map((item) => field(item, 'summary-item-title'))).toEqual([
      'The Silent Harbor',
      'The Silent Harbor',
      'The Silent Harbor',
    ]);
    expect(items.map((item) => field(item, 'summary-item-datetime'))).toEqual([
      '2026-09-15 16:00',
      '2026-09-15 16:00',
      '2026-09-15 16:00',
    ]);
    expect(query('summary-total')?.textContent).toBe('Total: 146.00 PLN');
  });

  it('prices rows 6 to 10 and 11 to 14 differently from rows 1 to 5', async () => {
    await render(['R6C5', 'R11C5']);

    expect(queryAll('summary-item-price').map((price) => price.textContent)).toEqual([
      '32.00 PLN',
      '39.00 PLN',
    ]);
    expect(query('summary-total')?.textContent).toBe('Total: 71.00 PLN');
  });

  it('Remove takes a ticket out of the booking and updates the total', async () => {
    await render(['R7C12', 'R15C1', 'R15C2']);

    click(queryAll('summary-item-remove-button')[0]);

    expect(queryAll('summary-item')).toHaveLength(1);
    expect(query('summary-total')?.textContent).toBe('Total: 89.00 PLN');
    expect(JSON.parse(sessionStorage.getItem('cinescope.booking') ?? 'null')).toEqual({
      screeningId: 1,
      seats: ['R15C1', 'R15C2'],
    });
  });

  it('removing the last ticket opens the seat map', async () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    await render(['R7C12']);

    click(query('summary-item-remove-button') as HTMLElement);

    expect(navigate).toHaveBeenCalledWith(['/screenings', '1', 'seats']);
  });

  it('Back opens the seat map and Confirm opens the checkout', async () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    await render(['R7C12']);

    click(query('back-button') as HTMLElement);
    expect(navigate).toHaveBeenLastCalledWith(['/screenings', '1', 'seats']);

    click(query('confirm-button') as HTMLElement);
    expect(navigate).toHaveBeenLastCalledWith(['/screenings', '1', 'checkout']);
  });

  it('redirects to the list when the screening cannot be loaded', async () => {
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    sessionStorage.setItem(
      'cinescope.booking',
      JSON.stringify({ screeningId: 1, seats: ['R7C12'] }),
    );
    fixture = TestBed.createComponent(Summary);
    fixture.detectChanges();
    http
      .expectOne('http://localhost:3000/screenings/1')
      .flush({}, { status: 404, statusText: 'Not Found' });
    await settle();

    expect(navigate).toHaveBeenCalledWith('/');
  });
});
