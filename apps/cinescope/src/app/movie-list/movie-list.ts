import { Component, computed, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router } from '@angular/router';
import { CinemaApi } from '../cinema-api';
import { addDays, parseIsoDate, startOfDay, toIsoDate, weekdayName } from '../dates';

interface DayOption {
  iso: string;
  label: string;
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
  private readonly queryParamMap = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly today = startOfDay(new Date());
  protected readonly dayOptions: DayOption[] = Array.from({ length: 5 }, (_, offset) => {
    const day = addDays(this.today, offset);
    return { iso: toIsoDate(day), label: offset === 0 ? 'Today' : weekdayName(day) };
  });

  /** The `date` query parameter; a missing, invalid or past date selects today. */
  protected readonly selectedDay = computed(() => {
    const requested = parseIsoDate(this.queryParamMap().get('date'));
    return requested && requested.getTime() >= this.today.getTime() ? requested : this.today;
  });
  protected readonly selectedIso = computed(() => toIsoDate(this.selectedDay()));

  protected readonly listing = resource({
    params: () => this.selectedIso(),
    loader: ({ params: date }) => this.api.loadMovieListing(date),
  });

  protected selectDate(iso: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { date: iso } });
  }

  protected onDatePicked(picked: Date | null): void {
    if (picked && picked.getTime() >= this.today.getTime()) {
      this.selectDate(toIsoDate(picked));
    }
  }

  protected openScreening(id: number): void {
    void this.router.navigate(['/screenings', id, 'seats']);
  }
}
