import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule, MatDatepickerInputEvent } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../api';
import { addDays, parseIsoDate, startOfToday, toIsoDate, weekdayName } from '../dates';
import { Movie, Screening } from '../models';

interface DayOption {
  iso: string;
  label: string;
}

interface MovieGroup {
  movie: Movie;
  screenings: Screening[];
}

type LoadState = 'loading' | 'error' | 'loaded';

@Component({
  selector: 'app-movie-list',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MovieList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private readonly todayDate = startOfToday();
  private readonly todayIso = toIsoDate(this.todayDate);

  readonly days: DayOption[] = [0, 1, 2, 3, 4].map((offset) => {
    const date = addDays(this.todayDate, offset);
    return { iso: toIsoDate(date), label: offset === 0 ? 'Today' : weekdayName(date) };
  });

  readonly loadState = signal<LoadState>('loading');
  private readonly movies = signal<Movie[]>([]);
  private readonly screenings = signal<Screening[]>([]);

  private readonly queryParams = toSignal(this.route.queryParamMap, { requireSync: true });

  /** The selected day as ISO date; a missing, invalid or past `date` selects today. */
  readonly selectedDate = computed(() => {
    const date = parseIsoDate(this.queryParams().get('date'));
    if (!date) {
      return this.todayIso;
    }
    const iso = toIsoDate(date);
    return iso >= this.todayIso ? iso : this.todayIso;
  });

  readonly groups = computed<MovieGroup[]>(() => {
    const date = this.selectedDate();
    const screeningsOfDay = this.screenings().filter((screening) => screening.date === date);
    return this.movies()
      .map((movie) => ({
        movie,
        screenings: screeningsOfDay
          .filter((screening) => screening.movieId === movie.id)
          .sort((a, b) => a.time.localeCompare(b.time)),
      }))
      .filter((group) => group.screenings.length > 0);
  });

  readonly minDate = this.todayDate;
  readonly dateControl = new FormControl<Date | null>(null);

  constructor() {
    // Keep the datepicker showing the selected day, including when the URL changes.
    effect(() => {
      this.dateControl.setValue(parseIsoDate(this.selectedDate()), { emitEvent: false });
    });
    this.load();
  }

  load(): void {
    this.loadState.set('loading');
    forkJoin({ movies: this.api.getMovies(), screenings: this.api.getScreenings() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ movies, screenings }) => {
          this.movies.set(movies);
          this.screenings.set(screenings);
          this.loadState.set('loaded');
        },
        error: () => this.loadState.set('error'),
      });
  }

  selectDate(iso: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { date: iso } });
  }

  onDateChange(event: MatDatepickerInputEvent<Date>): void {
    // Dates before today cannot be chosen: the datepicker goes back to the selected day.
    if (event.value && toIsoDate(event.value) >= this.todayIso) {
      this.selectDate(toIsoDate(event.value));
    } else {
      this.dateControl.setValue(parseIsoDate(this.selectedDate()), { emitEvent: false });
    }
  }
}
