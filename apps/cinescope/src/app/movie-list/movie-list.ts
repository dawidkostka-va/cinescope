import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { CinemaApi } from '../cinema-api';
import { addDays, englishWeekday, parseIsoDate, startOfToday, toIsoDate } from '../dates';
import { Movie, Screening } from '../models';

interface DayOption {
  iso: string;
  label: string;
  selected: boolean;
}

interface MovieCard {
  movie: Movie;
  screenings: Screening[];
}

type MovieListState = { status: 'loading' } | { status: 'error' } | { status: 'loaded'; cards: MovieCard[] };

const LOADING: MovieListState = { status: 'loading' };
const ERROR: MovieListState = { status: 'error' };

function buildCards(movies: Movie[], screenings: Screening[], date: string): MovieCard[] {
  return movies
    .map((movie) => ({
      movie,
      screenings: screenings
        .filter((s) => s.movieId === movie.id && s.date === date)
        .sort((a, b) => a.time.localeCompare(b.time)),
    }))
    .filter((card) => card.screenings.length > 0);
}

@Component({
  selector: 'app-movie-list',
  imports: [ReactiveFormsModule, MatButtonModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Bound from the `date` query parameter (see withComponentInputBinding). */
  readonly date = input<string | null>(null);

  readonly today = startOfToday();
  readonly selected = computed(() => {
    const parsed = parseIsoDate(this.date());
    return parsed && parsed >= this.today ? parsed : this.today;
  });
  readonly selectedIso = computed(() => toIsoDate(this.selected()));

  readonly days = computed<DayOption[]>(() => {
    const iso = this.selectedIso();
    return [0, 1, 2, 3, 4].map((offset) => {
      const day = addDays(this.today, offset);
      const dayIso = toIsoDate(day);
      return {
        iso: dayIso,
        label: offset === 0 ? 'Today' : englishWeekday(day),
        selected: dayIso === iso,
      };
    });
  });

  readonly dateControl = new FormControl<Date | null>(null);

  private readonly attempt = signal(0);

  readonly state = toSignal(
    toObservable(computed(() => ({ date: this.selectedIso(), attempt: this.attempt() }))).pipe(
      switchMap(({ date }) =>
        this.api.getMoviesForDay(date).pipe(
          map((data): MovieListState => ({ status: 'loaded', cards: buildCards(data.movies, data.screenings, date) })),
          startWith(LOADING),
          catchError(() => of(ERROR)),
        ),
      ),
    ),
    { initialValue: LOADING },
  );

  constructor() {
    effect(() => {
      this.dateControl.setValue(this.selected(), { emitEvent: false });
    });
  }

  selectDay(iso: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { date: iso } });
  }

  onDatePicked(value: Date | null): void {
    if (!value || value < this.today) {
      // A date that cannot be chosen is not applied; the field shows the selected day again.
      this.dateControl.setValue(this.selected(), { emitEvent: false });
      return;
    }
    this.selectDay(toIsoDate(value));
  }

  openScreening(id: number): void {
    void this.router.navigate(['/screenings', id, 'seats']);
  }

  retry(): void {
    this.attempt.update((n) => n + 1);
  }
}
