import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../api.service';
import { BookingService } from '../booking.service';
import { showDate } from '../dates';
import { Screening } from '../models';
import {
  Cell,
  MAX_SEATS,
  SeatState,
  buildAuditorium,
  cellIds,
  itemsFromSeats,
} from '../seating';
import { ToastService } from '../toast/toast';

const LEGEND: { state: SeatState; label: string }[] = [
  { state: 'available', label: 'Available' },
  { state: 'selected', label: 'Selected' },
  { state: 'unavailable', label: 'Unavailable' },
  { state: 'accessible', label: 'Accessible' },
];

@Component({
  selector: 'app-seat-map',
  imports: [MatButtonModule],
  templateUrl: './seat-map.html',
  styleUrl: './seat-map.scss',
})
export class SeatMap {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly booking = inject(BookingService);
  private readonly toast = inject(ToastService);

  protected readonly rows = buildAuditorium();
  protected readonly legend = LEGEND;
  protected readonly screening = signal<Screening | null>(null);
  private readonly screeningId: number;

  protected readonly subtitle = computed(() => {
    const s = this.screening();
    return s ? `Show Date: ${showDate(s.date, s.time)}` : '';
  });

  private readonly occupied = computed(() => new Set(this.screening()?.occupiedSeats ?? []));
  private readonly selected = computed(() => new Set(this.booking.seats()));

  protected readonly count = computed(() => this.booking.seats().length);

  protected readonly selectionLines = computed(() => {
    const byRow = new Map<number, string[]>();
    for (const item of itemsFromSeats(this.booking.seats())) {
      const label = item.colStart === item.colEnd ? `${item.colStart}` : `${item.colStart}-${item.colEnd}`;
      byRow.set(item.row, [...(byRow.get(item.row) ?? []), label]);
    }
    return [...byRow.entries()].map(([row, labels]) => ({ row, text: `Row ${row}: ${labels.join(', ')}` }));
  });

  constructor() {
    const route = inject(ActivatedRoute);
    const id = route.snapshot.paramMap.get('id') ?? '';
    this.screeningId = Number(id);
    this.api
      .screeningWithMovie(id)
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe({
        next: ({ screening }) => {
          const current = this.booking.booking();
          if (!current || current.paid || current.screeningId !== screening.id) {
            this.booking.start(screening.id);
          }
          this.screening.set(screening);
        },
        error: () => {
          this.router.navigateByUrl('/');
        },
      });
  }

  protected stateOf(cell: Cell): SeatState {
    const ids = cellIds(cell);
    const occupied = this.occupied();
    if (ids.some((id) => occupied.has(id))) {
      return 'unavailable';
    }
    const selected = this.selected();
    if (ids.every((id) => selected.has(id))) {
      return 'selected';
    }
    return cell.accessible ? 'accessible' : 'available';
  }

  protected toggle(cell: Cell): void {
    const state = this.stateOf(cell);
    if (state === 'unavailable') {
      return;
    }
    const ids = cellIds(cell);
    const seats = this.booking.seats();
    if (state === 'selected') {
      this.booking.setSeats(seats.filter((id) => !ids.includes(id)));
      return;
    }
    if (seats.length + ids.length > MAX_SEATS) {
      this.toast.show('Maximum 10 seats per booking');
      return;
    }
    this.booking.setSeats([...seats, ...ids]);
  }

  protected cancel(): void {
    this.booking.clear();
    this.router.navigateByUrl('/');
  }

  protected next(): void {
    if (this.count() === 0) {
      return;
    }
    this.router.navigate(['/screenings', this.screeningId, 'summary']);
  }
}
