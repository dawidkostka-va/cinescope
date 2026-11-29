import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerInputEvent, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, forkJoin, map } from 'rxjs';
import { ApiService } from '../core/api.service';
import { addDays, parseIso, startOfToday, toIso, weekdayName } from '../core/dates';
import { Movie, Screening } from '../core/models';

type LoadState = 'loading' | 'error' | 'loaded';

interface Day {
  iso: string;
  label: string;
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

  protected readonly today = startOfToday();
  private readonly todayIso = toIso(this.today);
  protected readonly days: Day[] = Array.from({ length: 5 }, (_, i) => {
    const date = addDays(this.today, i);
    return { iso: toIso(date), label: i === 0 ? 'Today' : weekdayName(date) };
  });

  private readonly queryDate = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('date'))),
    { initialValue: null },
  );

  protected readonly selectedIso = computed(() => {
    const raw = this.queryDate();
    return raw !== null && parseIso(raw) && raw >= this.todayIso ? raw : this.todayIso;
  });

  protected readonly pickerControl = new FormControl<Date | null>(null);

  protected readonly state = signal<LoadState>('loading');
  private readonly movies = signal<Movie[]>([]);
  private readonly screenings = signal<Screening[]>([]);
  private request?: Subscription;

  protected readonly cards = computed(() => {
    const date = this.selectedIso();
    const onDay = this.screenings()
      .filter((s) => s.date === date)
      .sort((a, b) => a.time.localeCompare(b.time));
    return this.movies()
      .map((movie) => ({ movie, screenings: onDay.filter((s) => s.movieId === movie.id) }))
      .filter((card) => card.screenings.length > 0);
  });

  constructor() {
    effect(() => {
      this.selectedIso();
      untracked(() => this.syncPicker());
    });
    this.load();
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
  }

  protected load(): void {
    this.request?.unsubscribe();
    this.state.set('loading');
    this.request = forkJoin({
      movies: this.api.getMovies(),
      screenings: this.api.getScreenings(),
    }).subscribe({
      next: ({ movies, screenings }) => {
        this.movies.set(movies);
        this.screenings.set(screenings);
        this.state.set('loaded');
      },
      error: () => this.state.set('error'),
    });
  }

  protected openScreening(id: number): void {
    this.router.navigate(['/screenings', id, 'seats']);
  }

  protected selectDay(iso: string): void {
    this.router.navigate(['/'], { queryParams: { date: iso } });
  }

  protected onPick(event: MatDatepickerInputEvent<Date>): void {
    const date = event.value;
    if (!date) {
      return;
    }
    const iso = toIso(date);
    if (iso < this.todayIso) {
      this.syncPicker();
      return;
    }
    this.selectDay(iso);
    this.pickerControl.setValue(this.days.some((d) => d.iso === iso) ? null : date, {
      emitEvent: false,
    });
  }

  private syncPicker(): void {
    const iso = this.selectedIso();
    const inDays = this.days.some((d) => d.iso === iso);
    this.pickerControl.setValue(inDays ? null : parseIso(iso), { emitEvent: false });
  }
}
