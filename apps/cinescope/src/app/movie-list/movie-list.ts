import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CinemaApi } from '../cinema-api';
import { addDays, parseIsoDate, startOfToday, toIsoDate, WEEKDAYS } from '../dates';
import { Movie, Screening } from '../models';

interface MovieCard {
  movie: Movie;
  screenings: Screening[];
}

@Component({
  selector: 'app-movie-list',
  imports: [
    RouterLink,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);

  protected readonly today = startOfToday();
  protected readonly todayIso = toIsoDate(this.today);

  /** The `date` query parameter, bound by the router. */
  readonly date = input<string>();

  /** The selected day as `YYYY-MM-DD`; a missing, invalid or past date selects today. */
  protected readonly selectedIso = computed(() => {
    const requested = parseIsoDate(this.date());
    const iso = requested ? toIsoDate(requested) : this.todayIso;
    return iso < this.todayIso ? this.todayIso : iso;
  });

  protected readonly selectedDate = computed(() => parseIsoDate(this.selectedIso()));

  /** Today and the next four days. */
  protected readonly days = [0, 1, 2, 3, 4].map((offset) => {
    const date = addDays(this.today, offset);
    return {
      iso: toIsoDate(date),
      label: offset === 0 ? 'Today' : WEEKDAYS[date.getDay()],
    };
  });

  protected readonly data = rxResource({
    params: () => this.selectedIso(),
    stream: ({ params: date }) =>
      forkJoin({ movies: this.api.movies(), screenings: this.api.screeningsOn(date) }),
  });

  /** One card per movie with at least one screening on the selected day. */
  protected readonly cards = computed<MovieCard[]>(() => {
    const loaded = this.data.value();
    if (!loaded) {
      return [];
    }
    return loaded.movies.flatMap((movie) => {
      const screenings = loaded.screenings
        .filter((screening) => screening.movieId === movie.id)
        .sort((a, b) => a.time.localeCompare(b.time));
      return screenings.length > 0 ? [{ movie, screenings }] : [];
    });
  });

  protected onDatePicked(date: Date | null): void {
    if (date) {
      void this.router.navigate(['/'], { queryParams: { date: toIsoDate(date) } });
    }
  }
}
