import { Component, computed, inject, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CinemaApi } from '../cinema-api';
import { Movie, Screening } from '../cinema.model';
import { addDays, parseIsoDate, startOfDay, toIsoDate, weekdayName } from '../dates';

interface MovieCard {
  movie: Movie;
  screenings: Screening[];
}

@Component({
  selector: 'app-movie-list',
  imports: [MatButtonModule, MatDatepickerModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule],
  templateUrl: './movie-list.html',
  styleUrl: './movie-list.scss',
})
export class MovieList {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly today = startOfDay(new Date());
  protected readonly todayIso = toIsoDate(this.today);

  /** Today and the next four days; the first is labelled `Today`. */
  protected readonly dayButtons = Array.from({ length: 5 }, (_, offset) => {
    const date = addDays(this.today, offset);
    return { iso: toIsoDate(date), label: offset === 0 ? 'Today' : weekdayName(date) };
  });

  private readonly query = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  /** The `date` query parameter, or today when it is missing, invalid or in the past. */
  protected readonly selectedDate = computed(() => {
    const requested = parseIsoDate(this.query().get('date'));
    return requested && requested.getTime() >= this.today.getTime() ? requested : this.today;
  });
  protected readonly selectedIso = computed(() => toIsoDate(this.selectedDate()));

  private readonly attempt = signal(0);

  protected readonly data = resource({
    params: () => ({ date: this.selectedIso(), attempt: this.attempt() }),
    loader: ({ params }) =>
      Promise.all([firstValueFrom(this.api.movies()), firstValueFrom(this.api.screeningsOnDate(params.date))]).then(
        ([movies, screenings]) => ({ movies, screenings }),
      ),
  });

  protected readonly cards = computed<MovieCard[]>(() => {
    const loaded = this.data.value();
    if (!loaded) {
      return [];
    }
    return loaded.movies
      .map((movie) => ({
        movie,
        screenings: loaded.screenings
          .filter((screening) => screening.movieId === movie.id && screening.date === this.selectedIso())
          .sort((a, b) => a.time.localeCompare(b.time)),
      }))
      .filter((card) => card.screenings.length > 0);
  });

  protected selectDay(iso: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { date: iso } });
  }

  protected onDatePicked(value: Date | null): void {
    const chosen = value && value.getTime() >= this.today.getTime() ? value : this.today;
    this.selectDay(toIsoDate(chosen));
  }

  protected retry(): void {
    this.attempt.update((count) => count + 1);
  }

  protected openScreening(id: number): void {
    void this.router.navigate(['/screenings', id, 'seats']);
  }
}
