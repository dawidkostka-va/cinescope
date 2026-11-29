import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { addDays, parseIsoDate, startOfToday, toIsoDate, weekdayName } from '../../core/dates';
import { Movie, Screening } from '../../core/models';

interface DayButton {
  iso: string;
  label: string;
}

@Component({
  selector: 'app-movie-list',
  imports: [ReactiveFormsModule, MatButtonModule, MatCardModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly queryParams = toSignal(inject(ActivatedRoute).queryParamMap);

  protected readonly today = startOfToday();
  private readonly todayIso = toIsoDate(this.today);

  protected readonly days: DayButton[] = Array.from({ length: 5 }, (_, i) => {
    const date = addDays(this.today, i);
    return { iso: toIsoDate(date), label: i === 0 ? 'Today' : weekdayName(date) };
  });

  protected readonly selectedDate = computed(() => {
    const raw = this.queryParams()?.get('date') ?? '';
    return parseIsoDate(raw) && raw >= this.todayIso ? raw : this.todayIso;
  });

  private readonly pickerDate = computed(() => {
    const selected = this.selectedDate();
    return this.days.some((day) => day.iso === selected) ? null : parseIsoDate(selected);
  });

  protected readonly dateControl = new FormControl<Date | null>(null);

  protected readonly status = signal<'loading' | 'error' | 'loaded'>('loading');
  private readonly movies = signal<Movie[]>([]);
  private readonly screenings = signal<Screening[]>([]);

  protected readonly cards = computed(() => {
    const date = this.selectedDate();
    const onDay = this.screenings().filter((screening) => screening.date === date);
    return this.movies()
      .map((movie) => ({
        movie,
        screenings: onDay.filter((s) => s.movieId === movie.id).sort((a, b) => a.time.localeCompare(b.time)),
      }))
      .filter((card) => card.screenings.length > 0);
  });

  constructor() {
    effect(() => this.dateControl.setValue(this.pickerDate(), { emitEvent: false }));
    this.load();
  }

  protected load(): void {
    this.status.set('loading');
    forkJoin([this.api.movies(), this.api.screenings()])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([movies, screenings]) => {
          this.movies.set(movies);
          this.screenings.set(screenings);
          this.status.set('loaded');
        },
        error: () => this.status.set('error'),
      });
  }

  protected selectDate(iso: string): void {
    this.router.navigate([], { queryParams: { date: iso } });
  }

  protected pickDate(date: Date | null): void {
    if (date && date >= this.today) {
      this.selectDate(toIsoDate(date));
    }
  }

  protected openSeats(screeningId: number): void {
    this.router.navigate(['/screenings', screeningId, 'seats']);
  }
}
