import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerInputEvent, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { addDays, parseIsoDate, startOfToday, toIsoDate, weekdayName } from '../core/dates';
import { Movie, Screening } from '../core/models';

interface Day {
  label: string;
  date: string;
}

interface MovieCard {
  movie: Movie;
  screenings: Screening[];
}

@Component({
  selector: 'app-movie-list',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly today = startOfToday();
  protected readonly days: Day[] = Array.from({ length: 5 }, (_, i) => {
    const date = addDays(this.today, i);
    return { label: i === 0 ? 'Today' : weekdayName(date), date: toIsoDate(date) };
  });

  private readonly queryParams = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  protected readonly selectedDate = computed(() => {
    const raw = this.queryParams().get('date');
    const parsed = parseIsoDate(raw);
    return raw && parsed && parsed >= this.today ? raw : toIsoDate(this.today);
  });

  protected readonly status = signal<'loading' | 'error' | 'loaded'>('loading');
  private readonly movies = signal<Movie[]>([]);
  private readonly screenings = signal<Screening[]>([]);

  protected readonly cards = computed<MovieCard[]>(() => {
    const date = this.selectedDate();
    const onDay = this.screenings()
      .filter((screening) => screening.date === date)
      .sort((a, b) => a.time.localeCompare(b.time));
    return this.movies()
      .map((movie) => ({
        movie,
        screenings: onDay.filter((screening) => screening.movieId === movie.id),
      }))
      .filter((card) => card.screenings.length > 0);
  });

  protected readonly dateControl = new FormControl<Date | null>(null);

  constructor() {
    this.load();
    effect(() => this.syncPicker(this.selectedDate()));
  }

  protected load(): void {
    this.status.set('loading');
    forkJoin({ movies: this.api.movies(), screenings: this.api.screenings() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ movies, screenings }) => {
          this.movies.set(movies);
          this.screenings.set(screenings);
          this.status.set('loaded');
        },
        error: () => this.status.set('error'),
      });
  }

  protected selectDay(date: string): void {
    this.router.navigate([], { queryParams: { date } });
  }

  protected onPick(event: MatDatepickerInputEvent<Date>): void {
    const picked = event.value;
    if (!picked || picked < this.today) {
      this.syncPicker(this.selectedDate());
      return;
    }
    const date = toIsoDate(picked);
    this.syncPicker(date);
    this.selectDay(date);
  }

  protected openSeats(screening: Screening): void {
    this.router.navigate(['/screenings', screening.id, 'seats']);
  }

  private syncPicker(date: string): void {
    const inButtons = this.days.some((day) => day.date === date);
    this.dateControl.setValue(inButtons ? null : parseIsoDate(date), { emitEvent: false });
  }
}
