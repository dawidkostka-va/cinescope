import { Component, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerInputEvent, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../api.service';
import { addDays, parseIso, startOfToday, toIso, WEEKDAYS } from '../dates';
import { Movie, Screening } from '../models';

@Component({
  selector: 'app-movie-list',
  imports: [ReactiveFormsModule, MatButtonModule, MatCardModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly today = startOfToday();
  private readonly todayIso = toIso(this.today);
  protected readonly days = Array.from({ length: 5 }, (_, index) => {
    const date = addDays(this.today, index);
    return { iso: toIso(date), label: index === 0 ? 'Today' : WEEKDAYS[date.getDay()] };
  });

  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly selectedDate = computed(() => {
    const raw = this.query().get('date');
    return raw && parseIso(raw) && raw >= this.todayIso ? raw : this.todayIso;
  });

  protected readonly pickerControl = new FormControl<Date | null>(null);

  protected readonly status = signal<'loading' | 'error' | 'loaded'>('loading');
  private readonly movies = signal<Movie[]>([]);
  private readonly screenings = signal<Screening[]>([]);

  protected readonly cards = computed(() => {
    const date = this.selectedDate();
    return this.movies()
      .map((movie) => ({
        movie,
        screenings: this.screenings()
          .filter((s) => s.movieId === movie.id && s.date === date)
          .sort((a, b) => a.time.localeCompare(b.time)),
      }))
      .filter((card) => card.screenings.length > 0);
  });

  constructor() {
    effect(() => {
      const selected = this.selectedDate();
      const inRow = this.days.some((day) => day.iso === selected);
      this.pickerControl.setValue(inRow ? null : parseIso(selected), { emitEvent: false });
    });
    this.load();
  }

  protected load(): void {
    this.status.set('loading');
    forkJoin({ movies: this.api.getMovies(), screenings: this.api.getScreenings() })
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: ({ movies, screenings }) => {
          this.movies.set(movies);
          this.screenings.set(screenings);
          this.status.set('loaded');
        },
        error: () => this.status.set('error'),
      });
  }

  protected selectDay(iso: string): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { date: iso } });
  }

  protected onPick(event: MatDatepickerInputEvent<Date>): void {
    if (!event.value) {
      return;
    }
    const iso = toIso(event.value);
    if (iso < this.todayIso) {
      return;
    }
    if (this.days.some((day) => day.iso === iso)) {
      this.pickerControl.setValue(null, { emitEvent: false });
    }
    this.selectDay(iso);
  }

  protected openSeats(screeningId: number): void {
    this.router.navigate(['/screenings', screeningId, 'seats']);
  }
}
