import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../api.service';
import { addDays, parseIsoDate, startOfToday, toIsoDate, weekdayName } from '../dates';
import { Movie, Screening } from '../models';

interface DayButton {
  date: string;
  label: string;
}

interface MovieCard {
  movie: Movie;
  screenings: Screening[];
}

@Component({
  selector: 'app-movie-list',
  imports: [MatButtonModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly today = startOfToday();
  private readonly todayIso = toIsoDate(this.today);

  protected readonly days: DayButton[] = Array.from({ length: 5 }, (_, i) => {
    const date = addDays(this.today, i);
    return { date: toIsoDate(date), label: i === 0 ? 'Today' : weekdayName(date) };
  });

  private readonly queryParams = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly selectedDate = computed(() => {
    const value = this.queryParams().get('date');
    return value && parseIsoDate(value) && value >= this.todayIso ? value : this.todayIso;
  });

  protected readonly pickerValue = computed(() => {
    const selected = this.selectedDate();
    return this.days.some((d) => d.date === selected) ? null : parseIsoDate(selected);
  });

  protected readonly status = signal<'loading' | 'error' | 'loaded'>('loading');
  private readonly movies = signal<Movie[]>([]);
  private readonly screenings = signal<Screening[]>([]);
  private request?: Subscription;

  protected readonly cards = computed<MovieCard[]>(() => {
    const date = this.selectedDate();
    const ofDay = this.screenings().filter((s) => s.date === date);
    return this.movies()
      .map((movie) => ({
        movie,
        screenings: ofDay.filter((s) => s.movieId === movie.id).sort((a, b) => a.time.localeCompare(b.time)),
      }))
      .filter((card) => card.screenings.length > 0);
  });

  constructor() {
    this.load();
    this.destroyRef.onDestroy(() => this.request?.unsubscribe());
  }

  protected load(): void {
    this.request?.unsubscribe();
    this.status.set('loading');
    this.request = this.api
      .moviesAndScreenings()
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

  protected selectDate(date: string): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { date } });
  }

  protected onPickerChange(date: Date | null): void {
    if (date && !isNaN(date.getTime()) && date >= this.today) {
      this.selectDate(toIsoDate(date));
    }
  }

  protected openSeats(screening: Screening): void {
    this.router.navigate(['/screenings', screening.id, 'seats']);
  }
}
