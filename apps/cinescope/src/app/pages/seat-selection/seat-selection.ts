import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { map, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { BookingService } from '../../core/booking.service';
import { showDate } from '../../core/dates';
import { Screening } from '../../core/models';
import {
  AUDITORIUM,
  MAX_SEATS,
  SeatCell,
  SeatState,
  isAccessible,
  isCouch,
  itemSize,
  sameItem,
  selectedRowLines,
  totalSeats,
} from '../../core/seating';
import { ToastService } from '../../core/toast.service';

const LEGEND: { state: SeatState; label: string }[] = [
  { state: 'available', label: 'Available' },
  { state: 'selected', label: 'Selected' },
  { state: 'unavailable', label: 'Unavailable' },
  { state: 'accessible', label: 'Accessible' },
];

@Component({
  selector: 'app-seat-selection',
  imports: [MatButtonModule],
  templateUrl: './seat-selection.html',
  styleUrl: './seat-selection.scss',
})
export class SeatSelection {
  private readonly api = inject(ApiService);
  private readonly bookingService = inject(BookingService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly screeningId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly rows = AUDITORIUM;
  protected readonly legend = LEGEND;

  private readonly screening = signal<Screening | null>(null);
  private readonly occupied = computed(() => new Set(this.screening()?.occupiedSeats ?? []));

  protected readonly subtitle = computed(() => {
    const screening = this.screening();
    return screening ? `Show Date: ${showDate(screening.date, screening.time)}` : '';
  });

  protected readonly items = computed(() => this.bookingService.booking()?.items ?? []);
  protected readonly seatCount = computed(() => totalSeats(this.items()));
  protected readonly rowLines = computed(() => selectedRowLines(this.items()));
  protected readonly ready = signal(false);

  constructor() {
    if (!Number.isInteger(this.screeningId)) {
      this.leave();
      return;
    }
    this.api
      .screening(this.screeningId)
      .pipe(
        tap((screening) => {
          this.screening.set(screening);
          this.bookingService.start(screening.id);
        }),
        switchMap((screening) => this.api.movie(screening.movieId).pipe(map(() => screening))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.ready.set(true),
        error: () => this.leave(),
      });
  }

  private leave(): void {
    this.router.navigateByUrl('/');
  }

  private isOccupied(cell: SeatCell): boolean {
    const occupied = this.occupied();
    for (let column = cell.from; column <= cell.to; column++) {
      if (occupied.has(`R${cell.row}C${column}`)) {
        return true;
      }
    }
    return false;
  }

  protected state(cell: SeatCell): SeatState {
    if (this.isOccupied(cell)) {
      return 'unavailable';
    }
    if (this.items().some((item) => sameItem(item, cell))) {
      return 'selected';
    }
    return isAccessible(cell) ? 'accessible' : 'available';
  }

  protected isCouch = isCouch;

  protected toggle(cell: SeatCell): void {
    const state = this.state(cell);
    const items = this.items();
    if (state === 'unavailable') {
      return;
    }
    if (state === 'selected') {
      this.bookingService.setItems(items.filter((item) => !sameItem(item, cell)));
      return;
    }
    if (totalSeats(items) + itemSize(cell) > MAX_SEATS) {
      this.toast.show('Maximum 10 seats per booking');
      return;
    }
    this.bookingService.setItems([...items, { row: cell.row, from: cell.from, to: cell.to }]);
  }

  protected cancel(): void {
    this.bookingService.clear();
    this.leave();
  }

  protected next(): void {
    if (this.items().length > 0) {
      this.router.navigate(['/screenings', this.screeningId, 'summary']);
    }
  }
}
