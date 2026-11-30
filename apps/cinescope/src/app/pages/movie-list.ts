import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDatepickerModule, MatDatepickerInputEvent } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Movie, Screening } from '../core/models';
import { addDays, parseIso, startOfToday, toIso, weekdayName } from '../core/util';

interface DayButton {
  iso: string;
  label: string;
}

@Component({
  selector: 'app-movie-list',
  imports: [MatButton, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly queryParams = toSignal(inject(ActivatedRoute).queryParamMap);

  protected readonly today = startOfToday();
  protected readonly dayButtons: DayButton[] = [0, 1, 2, 3, 4].map((offset) => {
    const date = addDays(this.today, offset);
    return { iso: toIso(date), label: offset === 0 ? 'Today' : weekdayName(date) };
  });

  protected readonly selectedIso = computed(() => {
    const date = parseIso(this.queryParams()?.get('date'));
    return date && date >= this.today ? toIso(date) : toIso(this.today);
  });
  protected readonly pickerValue = computed(() => {
    const iso = this.selectedIso();
    return this.dayButtons.some((b) => b.iso === iso) ? null : parseIso(iso);
  });

  protected readonly status = signal<'loading' | 'error' | 'loaded'>('loading');
  private readonly movies = signal<Movie[]>([]);
  private readonly screenings = signal<Screening[]>([]);

  protected readonly cards = computed(() => {
    const iso = this.selectedIso();
    const day = this.screenings().filter((s) => s.date === iso);
    return this.movies()
      .map((movie) => ({
        movie,
        screenings: day
          .filter((s) => s.movieId === movie.id)
          .sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0)),
      }))
      .filter((card) => card.screenings.length > 0);
  });

  constructor() {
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

  protected selectDay(iso: string): void {
    this.router.navigate([], { queryParams: { date: iso } });
  }

  protected pickDate(event: MatDatepickerInputEvent<Date>): void {
    const value = event.value;
    if (!value) return;
    const date = parseIso(toIso(value));
    if (date && date >= this.today) this.selectDay(toIso(date));
  }

  protected openSeats(id: number): void {
    this.router.navigate(['/screenings', id, 'seats']);
  }
}
