import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, forkJoin, map, Observable, of, startWith, switchMap } from 'rxjs';
import { CinescopeApi } from '../cinescope-api.service';
import { addDays, parseIsoDate, startOfToday, toIsoDate, weekdayName } from '../dates';
import { Movie, Screening } from '../models';

interface MovieCard {
  movie: Movie;
  screenings: Screening[];
}

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'loaded'; cards: MovieCard[] };

interface DayOption {
  iso: string;
  label: string;
}

function buildCards(movies: Movie[], screenings: Screening[]): MovieCard[] {
  return movies
    .map((movie) => ({
      movie,
      screenings: screenings
        .filter((screening) => screening.movieId === movie.id)
        .sort((a, b) => a.time.localeCompare(b.time)),
    }))
    .filter((card) => card.screenings.length > 0);
}

@Component({
  selector: 'app-movie-list',
  imports: [MatButton, MatDatepickerModule, MatFormFieldModule, MatInputModule, RouterLink],
  templateUrl: './movie-list.component.html',
  styleUrl: './movie-list.component.scss',
})
export class MovieListComponent {
  private readonly api = inject(CinescopeApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly today = startOfToday();
  readonly minDate = this.today;
  readonly days: DayOption[] = [0, 1, 2, 3, 4].map((offset) => {
    const date = addDays(this.today, offset);
    return { iso: toIsoDate(date), label: offset === 0 ? 'Today' : weekdayName(date) };
  });

  private readonly queryParams = toSignal(this.route.queryParamMap, { requireSync: true });

  /** The chosen day from `?date=`; a missing, invalid or past date selects today. */
  readonly selectedDate = computed(() => {
    const parsed = parseIsoDate(this.queryParams().get('date'));
    return parsed && parsed >= this.today ? parsed : this.today;
  });
  readonly selectedIso = computed(() => toIsoDate(this.selectedDate()));

  private readonly attempt = signal(0);

  private readonly state = toSignal(
    combineLatest({
      date: toObservable(this.selectedIso),
      attempt: toObservable(this.attempt),
    }).pipe(switchMap(({ date }) => this.load(date))),
    { initialValue: { status: 'loading' } as LoadState },
  );

  readonly status = computed(() => this.state().status);
  readonly cards = computed(() => {
    const state = this.state();
    return state.status === 'loaded' ? state.cards : [];
  });

  isSelected(day: DayOption): boolean {
    return day.iso === this.selectedIso();
  }

  selectDate(iso: string): void {
    this.router.navigate(['/'], { queryParams: { date: iso } });
  }

  onDatePicked(value: Date | null): void {
    if (value && value >= this.today) {
      this.selectDate(toIsoDate(value));
    }
  }

  retry(): void {
    this.attempt.update((count) => count + 1);
  }

  private load(date: string): Observable<LoadState> {
    return forkJoin({
      movies: this.api.movies(),
      screenings: this.api.screeningsOn(date),
    }).pipe(
      map(({ movies, screenings }): LoadState => ({ status: 'loaded', cards: buildCards(movies, screenings) })),
      startWith<LoadState>({ status: 'loading' }),
      catchError(() => of<LoadState>({ status: 'error' })),
    );
  }
}
