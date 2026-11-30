import { Component, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import {
  Observable,
  Subject,
  catchError,
  combineLatest,
  distinctUntilChanged,
  forkJoin,
  map,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { ApiService } from '../core/api.service';
import { WEEKDAY_NAMES, parseIsoDate, startOfDay, toIsoDate } from '../core/dates';
import { Movie, Screening } from '../core/models';

export interface MovieCard {
  movie: Movie;
  /** Screenings of the selected day, ordered by time. */
  screenings: Screening[];
}

export type MovieListState =
  { status: 'loading' } | { status: 'error' } | { status: 'loaded'; cards: MovieCard[] };

const LOADING: MovieListState = { status: 'loading' };
const FAILED: MovieListState = { status: 'error' };

interface DayButton {
  iso: string;
  label: string;
}

/** `?date=` when it is a valid ISO date on or after today, otherwise today. */
function resolveSelectedDate(param: string | null, today: string): string {
  if (param === null || parseIsoDate(param) === null || param < today) {
    return today;
  }
  return param;
}

/** Movies in backend order, keeping only those with at least one screening. */
function buildCards(movies: Movie[], screenings: Screening[]): MovieCard[] {
  return movies.flatMap((movie) => {
    const movieScreenings = screenings
      .filter((screening) => screening.movieId === movie.id)
      .sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
    return movieScreenings.length > 0 ? [{ movie, screenings: movieScreenings }] : [];
  });
}

@Component({
  selector: 'app-movie-list',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly todayDate = startOfDay(new Date());
  private readonly today = toIsoDate(this.todayDate);

  /** Today and the next four days; the first is labelled `Today`. */
  readonly days: DayButton[] = Array.from({ length: 5 }, (_, offset) => {
    const date = new Date(
      this.todayDate.getFullYear(),
      this.todayDate.getMonth(),
      this.todayDate.getDate() + offset,
    );
    return { iso: toIsoDate(date), label: offset === 0 ? 'Today' : WEEKDAY_NAMES[date.getDay()] };
  });

  readonly minDate = this.todayDate;

  private readonly retry$ = new Subject<void>();

  private readonly selectedDateParam$ = this.route.queryParamMap.pipe(
    map((params) => resolveSelectedDate(params.get('date'), this.today)),
    distinctUntilChanged(),
  );

  /** ISO date of the selected day, always valid (falls back to today). */
  readonly selectedDate = toSignal(this.selectedDateParam$, { initialValue: this.today });

  readonly state = toSignal(
    combineLatest([this.selectedDateParam$, this.retry$.pipe(startWith(undefined))]).pipe(
      switchMap(([date]) => this.loadDay(date)),
    ),
    { initialValue: LOADING },
  );

  readonly dateControl = new FormControl<Date | null>(null);

  constructor() {
    effect(() => {
      this.dateControl.setValue(parseIsoDate(this.selectedDate()), { emitEvent: false });
    });
  }

  isSelected(iso: string): boolean {
    return iso === this.selectedDate();
  }

  selectDate(iso: string): void {
    void this.router.navigate(['/'], { queryParams: { date: iso } });
  }

  onDatePicked(date: Date | null): void {
    // Dates before today cannot be chosen, not even by typing them (spec 4.1).
    if (date && toIsoDate(date) >= this.today) {
      this.selectDate(toIsoDate(date));
    } else {
      this.dateControl.setValue(parseIsoDate(this.selectedDate()), { emitEvent: false });
    }
  }

  openScreening(screeningId: number): void {
    void this.router.navigate(['/screenings', screeningId, 'seats']);
  }

  retry(): void {
    this.retry$.next();
  }

  private loadDay(date: string): Observable<MovieListState> {
    return forkJoin({
      movies: this.api.getMovies(),
      screenings: this.api.getScreeningsOn(date),
    }).pipe(
      map(({ movies, screenings }): MovieListState => ({
        status: 'loaded',
        cards: buildCards(movies, screenings),
      })),
      startWith(LOADING),
      catchError(() => of(FAILED)),
    );
  }
}
