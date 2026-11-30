import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerInputEvent, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { WEEKDAYS, parseIso, toIso } from '../core/dates';
import { Movie, Screening } from '../core/models';

@Component({
  selector: 'app-movie-list-page',
  imports: [MatButtonModule, MatCardModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieListPage {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly date = input<string | undefined>();

  protected readonly todayDate = (() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  })();
  protected readonly todayIso = toIso(this.todayDate);
  protected readonly days = Array.from({ length: 5 }, (_, i) => {
    const d = new Date(this.todayDate.getFullYear(), this.todayDate.getMonth(), this.todayDate.getDate() + i);
    return { iso: toIso(d), label: i === 0 ? 'Today' : WEEKDAYS[d.getDay()] };
  });

  protected readonly selectedIso = computed(() => {
    const parsed = parseIso(this.date());
    const iso = parsed ? toIso(parsed) : null;
    return iso && iso >= this.todayIso ? iso : this.todayIso;
  });
  protected readonly pickerValue = computed(() =>
    this.days.some((d) => d.iso === this.selectedIso()) ? null : parseIso(this.selectedIso()),
  );

  protected readonly status = signal<'loading' | 'error' | 'loaded'>('loading');
  private readonly movies = signal<Movie[]>([]);
  private readonly screenings = signal<Screening[]>([]);

  protected readonly cards = computed(() =>
    this.movies()
      .map((movie) => ({
        movie,
        screenings: this.screenings()
          .filter((s) => s.movieId === movie.id && s.date === this.selectedIso())
          .sort((a, b) => a.time.localeCompare(b.time)),
      }))
      .filter((card) => card.screenings.length > 0),
  );

  constructor() {
    this.load();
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

  protected selectDay(iso: string): void {
    this.router.navigate([], { queryParams: { date: iso } });
  }

  protected pickDate(event: MatDatepickerInputEvent<Date>): void {
    if (!event.value) return;
    const iso = toIso(event.value);
    if (iso >= this.todayIso) this.selectDay(iso);
  }

  protected openSeats(screeningId: number): void {
    this.router.navigate(['/screenings', screeningId, 'seats']);
  }
}
