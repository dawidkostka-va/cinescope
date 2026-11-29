import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, combineLatest, distinctUntilChanged, forkJoin, map, Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { CinemaApi } from '../cinema-api';
import { addDays, parseIsoDate, resolveSelectedDate, startOfToday, toIsoDate, weekdayName } from '../dates';
import { Movie, Screening } from '../cinema.models';

interface MovieGroup {
  movie: Movie;
  screenings: Screening[];
}

type ListState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; groups: MovieGroup[] };

@Component({
  selector: 'app-movie-list',
  imports: [
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    ReactiveFormsModule,
  ],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(CinemaApi);

  protected readonly today = startOfToday();

  protected readonly days = [0, 1, 2, 3, 4].map((offset) => {
    const date = addDays(this.today, offset);
    return { iso: toIsoDate(date), label: offset === 0 ? 'Today' : weekdayName(date) };
  });

  private readonly selectedDateIso$ = this.route.queryParamMap.pipe(
    map((params) => toIsoDate(resolveSelectedDate(params.get('date'), this.today))),
    distinctUntilChanged(),
  );

  protected readonly selectedDate = toSignal(this.selectedDateIso$, { requireSync: true });

  /** The datepicker shows the day only when it was chosen there, i.e. when it is not one of the five day buttons. */
  protected readonly pickerDate = computed(() => {
    const selected = this.selectedDate();
    return this.days.some((day) => day.iso === selected) ? null : parseIsoDate(selected);
  });

  protected readonly pickerControl = new FormControl<Date | null>(null);

  private readonly retry$ = new Subject<void>();

  protected readonly state = toSignal(
    combineLatest([this.selectedDateIso$, this.retry$.pipe(startWith(undefined))]).pipe(
      switchMap(([isoDate]) => this.loadMoviesOn(isoDate)),
    ),
    { initialValue: { status: 'loading' } as ListState },
  );

  constructor() {
    effect(() => {
      this.pickerControl.setValue(this.pickerDate(), { emitEvent: false });
    });
  }

  protected selectDay(isoDate: string): void {
    this.navigateToDate(isoDate);
  }

  protected onDatePicked(date: Date | null): void {
    if (date !== null) {
      this.navigateToDate(toIsoDate(date));
    }
  }

  protected retry(): void {
    this.retry$.next();
  }

  protected openScreening(screeningId: number): void {
    void this.router.navigate(['/screenings', screeningId, 'seats']);
  }

  private navigateToDate(isoDate: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { date: isoDate } });
  }

  private loadMoviesOn(isoDate: string): Observable<ListState> {
    return forkJoin([this.api.getMovies(), this.api.getScreeningsOnDate(isoDate)]).pipe(
      map(([movies, screenings]): ListState => ({ status: 'loaded', groups: groupByMovie(movies, screenings) })),
      startWith<ListState>({ status: 'loading' }),
      catchError(() => of<ListState>({ status: 'error' })),
    );
  }
}

function groupByMovie(movies: Movie[], screenings: Screening[]): MovieGroup[] {
  return movies
    .map((movie) => ({
      movie,
      screenings: screenings
        .filter((screening) => screening.movieId === movie.id)
        .sort((a, b) => a.time.localeCompare(b.time)),
    }))
    .filter((group) => group.screenings.length > 0);
}
