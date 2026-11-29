import { Component, computed, effect, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerInputEvent, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, startWith, Subject, switchMap } from 'rxjs';
import { Api } from '../core/api';
import { addDays, parseIsoDate, startOfToday, toIsoDate, weekdayName } from '../core/dates';
import { Movie, Screening } from '../core/models';

type ListState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; movies: Movie[]; screenings: Screening[] };

@Component({
  selector: 'app-movie-list',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  readonly date = input<string>();

  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly reload$ = new Subject<void>();

  protected readonly today = startOfToday();
  private readonly todayIso = toIsoDate(this.today);

  protected readonly days = Array.from({ length: 5 }, (_, i) => {
    const day = addDays(this.today, i);
    return { iso: toIsoDate(day), label: i === 0 ? 'Today' : weekdayName(day) };
  });

  protected readonly selectedDate = computed(() => {
    const requested = this.date();
    return requested && parseIsoDate(requested) && requested >= this.todayIso ? requested : this.todayIso;
  });

  protected readonly picker = new FormControl<Date | null>(null);

  protected readonly state = toSignal(
    this.reload$.pipe(
      startWith(undefined),
      switchMap(() =>
        forkJoin({ movies: this.api.movies(), screenings: this.api.screenings() }).pipe(
          map((data): ListState => ({ status: 'loaded', ...data })),
          catchError(() => of<ListState>({ status: 'error' })),
          startWith<ListState>({ status: 'loading' }),
        ),
      ),
    ),
    { requireSync: true },
  );

  protected readonly cards = computed(() => {
    const state = this.state();
    if (state.status !== 'loaded') {
      return [];
    }
    const date = this.selectedDate();
    return state.movies
      .map((movie) => ({
        movie,
        screenings: state.screenings
          .filter((s) => s.movieId === movie.id && s.date === date)
          .sort((a, b) => a.time.localeCompare(b.time)),
      }))
      .filter((card) => card.screenings.length > 0);
  });

  constructor() {
    effect(() => this.syncPicker());
  }

  protected retry(): void {
    this.reload$.next();
  }

  protected selectDay(iso: string): void {
    this.router.navigate([], { queryParams: { date: iso } });
  }

  protected onPick(event: MatDatepickerInputEvent<Date>): void {
    const picked = event.value;
    if (!picked) {
      this.selectDay(this.todayIso);
      return;
    }
    const iso = toIsoDate(picked);
    if (iso < this.todayIso) {
      this.syncPicker();
      return;
    }
    this.selectDay(iso);
    if (this.days.some((day) => day.iso === iso)) {
      this.picker.setValue(null);
    }
  }

  private syncPicker(): void {
    const selected = this.selectedDate();
    const custom = this.days.some((day) => day.iso === selected) ? null : parseIsoDate(selected);
    this.picker.setValue(custom, { emitEvent: false });
  }
}
