import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, EMPTY, Subject, catchError, switchMap, tap } from 'rxjs';
import { CinemaApi } from '../cinema-api';
import { addDays, parseIsoDate, toIsoDate, WEEKDAY_NAMES, fromIsoDate } from '../dates';
import { Movie, Screening } from '../models';

type LoadStatus = 'loading' | 'error' | 'loaded';

interface DayOption {
  iso: string;
  label: string;
}

interface MovieListing {
  movie: Movie;
  screenings: Screening[];
}

@Component({
  imports: [
    RouterLink,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  selector: 'app-movie-list',
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(CinemaApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly todayDate = new Date();
  readonly todayIso = toIsoDate(this.todayDate);
  readonly today = fromIsoDate(this.todayIso);

  readonly days: DayOption[] = Array.from({ length: 5 }, (_, offset) => {
    const date = addDays(this.todayDate, offset);
    return {
      iso: toIsoDate(date),
      label: offset === 0 ? 'Today' : WEEKDAY_NAMES[date.getDay()],
    };
  });

  private readonly queryParams = toSignal(this.route.queryParamMap, { requireSync: true });

  /** The day from the URL; a missing, invalid or past date selects today. */
  readonly selectedIso = computed(() => {
    const requested = parseIsoDate(this.queryParams().get('date'));
    return requested !== null && requested >= this.todayIso ? requested : this.todayIso;
  });

  readonly selectedDate = computed(() => fromIsoDate(this.selectedIso()));

  readonly status = signal<LoadStatus>('loading');
  private readonly movies = signal<Movie[]>([]);
  private readonly screenings = signal<Screening[]>([]);

  readonly listings = computed<MovieListing[]>(() => {
    const day = this.selectedIso();
    const dayScreenings = this.screenings().filter((screening) => screening.date === day);
    return this.movies()
      .map((movie) => ({
        movie,
        screenings: dayScreenings
          .filter((screening) => screening.movieId === movie.id)
          .sort((a, b) => a.time.localeCompare(b.time)),
      }))
      .filter((listing) => listing.screenings.length > 0);
  });

  private readonly reload = new Subject<void>();

  constructor() {
    this.reload
      .pipe(
        tap(() => this.status.set('loading')),
        switchMap(() =>
          forkJoin({ movies: this.api.getMovies(), screenings: this.api.getScreenings() }).pipe(
            catchError(() => {
              this.status.set('error');
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ movies, screenings }) => {
        this.movies.set(movies);
        this.screenings.set(screenings);
        this.status.set('loaded');
      });
    this.reload.next();
  }

  retry(): void {
    this.reload.next();
  }

  selectDay(iso: string): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { date: iso } });
  }

  onDatePicked(date: Date | null): void {
    if (!date) {
      return;
    }
    const iso = toIsoDate(date);
    if (iso >= this.todayIso) {
      this.selectDay(iso);
    }
  }
}
