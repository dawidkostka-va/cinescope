import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerInputEvent, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { addDays, parseIsoDate, startOfToday, toIsoDate, weekdayName } from '../core/dates';
import { Movie, Screening } from '../core/models';

interface DayOption {
  date: string;
  label: string;
}

interface MovieCard {
  movie: Movie;
  screenings: Screening[];
}

@Component({
  selector: 'app-movie-list',
  imports: [ReactiveFormsModule, MatButtonModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieListComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });

  protected readonly today = startOfToday();
  private readonly todayIso = toIsoDate(this.today);

  protected readonly days: DayOption[] = [0, 1, 2, 3, 4].map((offset) => {
    const d = addDays(this.today, offset);
    return { date: toIsoDate(d), label: offset === 0 ? 'Today' : weekdayName(d) };
  });

  protected readonly selectedDate = computed(() => {
    const raw = this.params().get('date');
    const parsed = parseIsoDate(raw);
    return parsed && toIsoDate(parsed) >= this.todayIso ? toIsoDate(parsed) : this.todayIso;
  });

  protected readonly dateControl = new FormControl<Date | null>(null);

  protected readonly status = signal<'loading' | 'error' | 'loaded'>('loading');
  private readonly movies = signal<Movie[]>([]);
  private readonly screenings = signal<Screening[]>([]);

  protected readonly cards = computed<MovieCard[]>(() => {
    const date = this.selectedDate();
    const onDay = this.screenings()
      .filter((s) => s.date === date)
      .sort((a, b) => a.time.localeCompare(b.time));
    return this.movies()
      .map((movie) => ({ movie, screenings: onDay.filter((s) => s.movieId === movie.id) }))
      .filter((card) => card.screenings.length > 0);
  });

  constructor() {
    effect(() => {
      this.params();
      const date = this.selectedDate();
      const inRow = this.days.some((d) => d.date === date);
      this.dateControl.setValue(inRow ? null : parseIsoDate(date), { emitEvent: false });
    });
    this.load();
  }

  protected load(): void {
    this.status.set('loading');
    forkJoin([this.api.movies(), this.api.screenings()]).subscribe({
      next: ([movies, screenings]) => {
        this.movies.set(movies);
        this.screenings.set(screenings);
        this.status.set('loaded');
      },
      error: () => this.status.set('error'),
    });
  }

  protected selectDate(date: string): void {
    this.router.navigate(['/'], { queryParams: { date } });
  }

  protected datePicked(event: MatDatepickerInputEvent<Date>): void {
    if (event.value) this.selectDate(toIsoDate(event.value));
  }

  protected openSeats(screening: Screening): void {
    this.router.navigate(['/screenings', screening.id, 'seats']);
  }
}
