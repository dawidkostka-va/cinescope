import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, forkJoin, map, Observable, of, startWith, switchMap } from 'rxjs';
import { CinemaApi } from '../cinema-api';
import { addDays, parseIsoDate, startOfDay, toIsoDate, weekdayName } from '../dates';
import { Movie, Screening } from '../models';

interface DayOption {
  iso: string;
  label: string;
}

interface MovieCard {
  movie: Movie;
  screenings: Screening[];
}

type ListState = { status: 'loading' } | { status: 'error' } | { status: 'loaded'; cards: MovieCard[] };

const LOADING: ListState = { status: 'loading' };

/** Movies with at least one screening on `date`, in backend order; screenings sorted by time. */
function buildCards(movies: Movie[], screenings: Screening[], date: string): MovieCard[] {
  return movies
    .map((movie) => ({
      movie,
      screenings: screenings
        .filter((screening) => screening.movieId === movie.id && screening.date === date)
        .sort((a, b) => a.time.localeCompare(b.time)),
    }))
    .filter((card) => card.screenings.length > 0);
}

@Component({
  selector: 'app-movie-list',
  imports: [
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly today = startOfDay(new Date());
  private readonly todayIso = toIsoDate(this.today);

  /** Today and the next four days. */
  readonly days: DayOption[] = [0, 1, 2, 3, 4].map((offset) => {
    const date = addDays(this.today, offset);
    return { iso: toIsoDate(date), label: offset === 0 ? 'Today' : weekdayName(date) };
  });

  readonly minDate = this.today;

  /** Selected day, always a valid ISO date that is not before today. */
  readonly selectedIso = toSignal(
    this.route.queryParamMap.pipe(map((params) => this.resolveDate(params.get('date')))),
    { requireSync: true },
  );

  /** The selected day when it is not one of the five buttons; the datepicker shows it. */
  readonly pickedDate = computed(() => {
    const iso = this.selectedIso();
    return this.days.some((day) => day.iso === iso) ? null : parseIsoDate(iso);
  });

  private readonly attempt = signal(0);

  readonly state = toSignal(
    toObservable(computed(() => ({ date: this.selectedIso(), attempt: this.attempt() }))).pipe(
      switchMap(({ date }) => this.load(date)),
    ),
    { initialValue: LOADING },
  );

  isSelected(iso: string): boolean {
    return iso === this.selectedIso();
  }

  selectDay(iso: string): void {
    this.navigateToDate(iso);
  }

  onDatePicked(value: Date | null): void {
    if (value === null) {
      return;
    }
    const iso = toIsoDate(value);
    if (iso < this.todayIso) {
      return;
    }
    this.navigateToDate(iso);
  }

  retry(): void {
    this.attempt.update((value) => value + 1);
  }

  openScreening(id: number): void {
    this.router.navigate(['/screenings', id, 'seats']);
  }

  private load(date: string): Observable<ListState> {
    return forkJoin({
      movies: this.api.getMovies(),
      screenings: this.api.getScreeningsOn(date),
    }).pipe(
      map(({ movies, screenings }): ListState => ({ status: 'loaded', cards: buildCards(movies, screenings, date) })),
      catchError((): Observable<ListState> => of({ status: 'error' })),
      startWith(LOADING),
    );
  }

  private resolveDate(raw: string | null): string {
    const parsed = parseIsoDate(raw);
    return parsed !== null && toIsoDate(parsed) >= this.todayIso ? toIsoDate(parsed) : this.todayIso;
  }

  private navigateToDate(iso: string): void {
    this.router.navigate(['/'], { queryParams: { date: iso } });
  }
}
