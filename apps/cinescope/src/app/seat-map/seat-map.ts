import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../api.service';
import { BookingService } from '../booking.service';
import { formatShowDate } from '../dates';
import { Movie, Screening } from '../models';
import { Cell, buildRows, describeSelection, MAX_SEATS, toItems } from '../seating';
import { ToastService } from '../toast.service';

type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

@Component({
  selector: 'app-seat-map',
  imports: [MatButtonModule],
  templateUrl: './seat-map.html',
  styleUrl: './seat-map.scss',
})
export class SeatMap {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly bookingService = inject(BookingService);
  private readonly toast = inject(ToastService);
  private readonly screeningId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly rows = buildRows();
  protected readonly legend: { state: SeatState; label: string }[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  protected readonly data = signal<{ screening: Screening; movie: Movie } | null>(null);
  protected readonly showDate = computed(() => {
    const screening = this.data()?.screening;
    return screening ? formatShowDate(screening.date, screening.time) : '';
  });

  private readonly occupied = computed(() => new Set(this.data()?.screening.occupiedSeats ?? []));
  private readonly seats = computed(() => this.bookingService.booking()?.seats ?? []);
  private readonly selected = computed(() => new Set(this.seats()));
  protected readonly count = computed(() => this.seats().length);
  protected readonly lines = computed(() => describeSelection(toItems(this.seats())));

  constructor() {
    this.api
      .loadScreeningWithMovie(this.screeningId)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (result) => {
          this.bookingService.startFor(result.screening.id);
          this.data.set(result);
        },
        error: () => this.router.navigate(['/']),
      });
  }

  protected state(cell: Cell): SeatState {
    if (cell.ids.some((id) => this.occupied().has(id))) {
      return 'unavailable';
    }
    if (cell.ids.every((id) => this.selected().has(id))) {
      return 'selected';
    }
    return cell.accessible ? 'accessible' : 'available';
  }

  protected toggle(cell: Cell): void {
    const state = this.state(cell);
    if (state === 'unavailable') {
      return;
    }
    const seats = this.seats();
    if (state === 'selected') {
      this.bookingService.setSeats(seats.filter((id) => !cell.ids.includes(id)));
    } else if (seats.length + cell.ids.length > MAX_SEATS) {
      this.toast.show('Maximum 10 seats per booking');
    } else {
      this.bookingService.setSeats([...seats, ...cell.ids]);
    }
  }

  protected cancel(): void {
    this.bookingService.clear();
    this.router.navigate(['/']);
  }

  protected next(): void {
    if (this.count() === 0) {
      return;
    }
    this.router.navigate(['/screenings', this.screeningId, 'summary']);
  }
}
