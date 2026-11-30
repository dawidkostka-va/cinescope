import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { BookingStore } from '../booking';
import { API_BASE_URL } from '../cinema-api';
import { Movie, Screening } from '../models';
import { Summary } from './summary';

const movie: Movie = { id: 2, title: 'Paws & Claws', genre: 'Animation', runtimeMinutes: 96, format: 'PL dubbing' };

const screening: Screening = {
  id: 10,
  movieId: 2,
  date: '2026-09-15',
  time: '16:00',
  occupiedSeats: [],
};

describe('Summary', () => {
  let http: HttpTestingController;
  let router: Router;
  let bookings: BookingStore;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [Summary],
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
    bookings = TestBed.inject(BookingStore);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  function setup(seats: string[]) {
    bookings.write({ screeningId: 10, seats });
    const fixture = TestBed.createComponent(Summary);
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/screenings/10`).flush(screening);
    http.expectOne(`${API_BASE_URL}/movies/2`).flush(movie);
    TestBed.flushEffects();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function byTestId(root: HTMLElement, id: string): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
  }

  function text(root: HTMLElement, id: string): string[] {
    return byTestId(root, id).map((el) => el.textContent?.trim() ?? '');
  }

  it('shows the title and one item per seat and couch, ordered by row and column', () => {
    const el = setup(['R15C1', 'R15C2', 'R7C12', 'R1C10']);

    expect(text(el, 'summary-title')).toEqual(['Your tickets']);
    expect(text(el, 'summary-item-row')).toEqual(['1', '7', '15']);
    expect(text(el, 'summary-item-seat')).toEqual(['10', '12', 'Couch 1-2']);
    expect(text(el, 'summary-item-title')).toEqual(['Paws & Claws', 'Paws & Claws', 'Paws & Claws']);
    expect(text(el, 'summary-item-datetime')).toEqual(['2026-09-15 16:00', '2026-09-15 16:00', '2026-09-15 16:00']);
    expect(text(el, 'summary-item-price')).toEqual(['25.00 PLN', '32.00 PLN', '89.00 PLN']);
    expect(text(el, 'summary-item-remove-button')).toEqual(['Remove', 'Remove', 'Remove']);
  });

  it('shows the total as the sum of the listed prices', () => {
    const el = setup(['R15C1', 'R15C2', 'R7C12', 'R1C10']);

    expect(text(el, 'summary-total')).toEqual(['Total: 146.00 PLN']);
  });

  it('removes an item from the booking and updates the total', () => {
    const el = setup(['R15C1', 'R15C2', 'R7C12']);
    expect(text(el, 'summary-total')).toEqual(['Total: 121.00 PLN']);

    // Items are in row order: the seat in row 7 comes before the couch in row 15.
    byTestId(el, 'summary-item-remove-button')[0].click();
    TestBed.flushEffects();
    expect(text(el, 'summary-item-seat')).toEqual(['Couch 1-2']);
    expect(text(el, 'summary-total')).toEqual(['Total: 89.00 PLN']);
    expect(bookings.read()?.seats.sort()).toEqual(['R15C1', 'R15C2']);
  });

  it('opens the seat map when the last item is removed', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const el = setup(['R7C12']);

    byTestId(el, 'summary-item-remove-button')[0].click();

    expect(navigate).toHaveBeenCalledWith(['/screenings', 10, 'seats']);
    expect(bookings.read()).toEqual({ screeningId: 10, seats: [] });
  });

  it('returns to the seat map on Back and opens checkout on Confirm', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const el = setup(['R7C12']);

    (byTestId(el, 'back-button')[0] as HTMLButtonElement).click();
    expect(navigate).toHaveBeenLastCalledWith(['/screenings', 10, 'seats']);

    (byTestId(el, 'confirm-button')[0] as HTMLButtonElement).click();
    expect(navigate).toHaveBeenLastCalledWith(['/screenings', 10, 'checkout']);
  });

  it('redirects to the movie list when the screening cannot be loaded', () => {
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    bookings.write({ screeningId: 10, seats: ['R7C12'] });
    const fixture = TestBed.createComponent(Summary);
    fixture.detectChanges();

    http.expectOne(`${API_BASE_URL}/screenings/10`).flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith('/');
    expect(byTestId(fixture.nativeElement, 'summary-title').length).toBe(0);
  });
});
