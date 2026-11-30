import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, Observable, of, startWith, switchMap } from 'rxjs';
import { CinemaApi } from '../core/cinema-api';
import { Movie, Screening } from '../core/cinema.models';
import {
  addDays,
  parseIsoDate,
  resolveSelectedDate,
  startOfDay,
  toIsoDate,
  WEEKDAY_NAMES,
} from '../core/dates';

interface DayOption {
  date: string;
  label: string;
}

interface MovieCard {
  movie: Movie;
  screenings: Screening[];
}

type MovieListState =
  { status: 'loading' } | { status: 'error' } | { status: 'loaded'; cards: MovieCard[] };

/** One card per movie with a screening on `date`, in backend order; screenings sorted by time. */
function buildCards(movies: Movie[], screenings: Screening[], date: string): MovieCard[] {
  return movies.flatMap((movie) => {
    const movieScreenings = screenings
      .filter((screening) => screening.movieId === movie.id && screening.date === date)
      .sort((a, b) => a.time.localeCompare(b.time));
    return movieScreenings.length > 0 ? [{ movie, screenings: movieScreenings }] : [];
  });
}

@Component({
  selector: 'app-movie-list',
  imports: [
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    RouterLink,
  ],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly minDate = startOfDay(new Date());
  readonly today = toIsoDate(this.minDate);
  readonly days: DayOption[] = Array.from({ length: 5 }, (_, index) => {
    const day = addDays(this.minDate, index);
    return { date: toIsoDate(day), label: index === 0 ? 'Today' : WEEKDAY_NAMES[day.getDay()] };
  });

  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  readonly selectedDate = computed(() => resolveSelectedDate(this.query().get('date'), this.today));
  readonly selectedDateValue = computed(() => parseIsoDate(this.selectedDate()));

  private readonly attempt = signal(0);
  private readonly request = computed(() => ({
    date: this.selectedDate(),
    attempt: this.attempt(),
  }));

  readonly state = toSignal(
    toObservable(this.request).pipe(switchMap(({ date }) => this.loadDay(date))),
    { initialValue: { status: 'loading' } as MovieListState },
  );

  isSelected(date: string): boolean {
    return date === this.selectedDate();
  }

  selectDay(date: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { date } });
  }

  onDatePicked(value: Date | null): void {
    if (!value) {
      return;
    }
    const date = toIsoDate(value);
    if (date < this.today) {
      return;
    }
    this.selectDay(date);
  }

  retry(): void {
    this.attempt.update((count) => count + 1);
  }

  private loadDay(date: string): Observable<MovieListState> {
    return forkJoin({
      movies: this.api.getMovies(),
      screenings: this.api.getScreenings(date),
    }).pipe(
      map(({ movies, screenings }): MovieListState => ({
        status: 'loaded',
        cards: buildCards(movies, screenings, date),
      })),
      catchError(() => of<MovieListState>({ status: 'error' })),
      startWith<MovieListState>({ status: 'loading' }),
    );
  }
}
