import { Component, computed, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Api } from '../api';
import { parseIsoDate, toIsoDate, WEEKDAYS } from '../dates';

@Component({
  selector: 'app-movie-list',
  imports: [MatButtonModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });

  private readonly today = new Date();
  readonly todayDate = new Date(this.today.getFullYear(), this.today.getMonth(), this.today.getDate());
  private readonly todayIso = toIsoDate(this.todayDate);

  readonly dayButtons = Array.from({ length: 5 }, (_, offset) => {
    const date = new Date(this.todayDate.getFullYear(), this.todayDate.getMonth(), this.todayDate.getDate() + offset);
    return { iso: toIsoDate(date), label: offset === 0 ? 'Today' : WEEKDAYS[date.getDay()] };
  });

  /** The day from the URL; a missing, invalid or past date selects today. */
  readonly selectedDate = computed(() => {
    const requested = parseIsoDate(this.query().get('date'));
    const requestedIso = requested ? toIsoDate(requested) : null;
    return requestedIso !== null && requestedIso >= this.todayIso ? requestedIso : this.todayIso;
  });

  readonly selectedDateValue = computed(() => parseIsoDate(this.selectedDate()));

  readonly data = rxResource({
    stream: () => forkJoin({ movies: this.api.getMovies(), screenings: this.api.getScreenings() }),
  });

  /** One card per movie that has a screening on the selected day, in backend order. */
  readonly cards = computed(() => {
    const loaded = this.data.value();
    if (!loaded) {
      return [];
    }
    const date = this.selectedDate();
    return loaded.movies
      .map((movie) => ({
        movie,
        screenings: loaded.screenings
          .filter((screening) => screening.movieId === movie.id && screening.date === date)
          .sort((a, b) => a.time.localeCompare(b.time)),
      }))
      .filter((card) => card.screenings.length > 0);
  });

  selectDay(iso: string): void {
    void this.router.navigate(['/'], { queryParams: { date: iso } });
  }

  onDatePicked(date: Date | null): void {
    if (date) {
      this.selectDay(toIsoDate(date));
    }
  }

  openScreening(id: number): void {
    void this.router.navigate(['/screenings', id, 'seats']);
  }
}
