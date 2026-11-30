import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButton } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { catchError, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../api.service';
import { addDays, resolveSelectedDate, startOfToday, toIsoDate, weekdayName } from '../dates';
import { Movie, Screening } from '../models';

interface MovieCard {
  movie: Movie;
  /** Screenings of this movie on the selected day, ordered by time. */
  screenings: Screening[];
}

type MovieListState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; cards: MovieCard[] };

function buildCards(movies: Movie[], screenings: Screening[]): MovieCard[] {
  return movies.flatMap((movie) => {
    const own = screenings
      .filter((screening) => screening.movieId === movie.id)
      .sort((a, b) => a.time.localeCompare(b.time));
    return own.length > 0 ? [{ movie, screenings: own }] : [];
  });
}

@Component({
  selector: 'app-movie-list',
  imports: [MatButton, MatDatepickerModule, MatFormField, MatLabel, MatInput, MatProgressSpinner],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** The `date` query parameter, bound by `withComponentInputBinding()`. */
  readonly date = input<string | null>(null);

  protected readonly today = startOfToday();
  protected readonly selectedDate = computed(() => resolveSelectedDate(this.date(), this.today));
  protected readonly selectedIso = computed(() => toIsoDate(this.selectedDate()));

  /** `Today` followed by the next four days. */
  protected readonly days = Array.from({ length: 5 }, (_, offset) => {
    const date = addDays(this.today, offset);
    return { iso: toIsoDate(date), label: offset === 0 ? 'Today' : weekdayName(date) };
  });

  private readonly attempt = signal(0);

  private readonly request = computed(() => ({ date: this.selectedIso(), attempt: this.attempt() }));

  protected readonly state = toSignal(
    toObservable(this.request).pipe(
      switchMap(({ date }) =>
        forkJoin({ movies: this.api.getMovies(), screenings: this.api.getScreeningsByDate(date) }).pipe(
          map(
            ({ movies, screenings }): MovieListState => ({
              status: 'loaded',
              cards: buildCards(movies, screenings),
            }),
          ),
          startWith<MovieListState>({ status: 'loading' }),
          catchError(() => of<MovieListState>({ status: 'error' })),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as MovieListState },
  );

  protected selectDay(iso: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { date: iso } });
  }

  /** A date typed or picked in the datepicker selects that day; dates before today cannot be chosen. */
  protected onDatePicked(date: Date | null): void {
    if (date && date >= this.today) {
      this.selectDay(toIsoDate(date));
    }
  }

  protected retry(): void {
    this.attempt.update((value) => value + 1);
  }

  protected openScreening(id: number): void {
    void this.router.navigate(['/screenings', id, 'seats']);
  }
}
