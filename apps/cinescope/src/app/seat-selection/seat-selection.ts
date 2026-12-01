import { Component, computed, effect, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { BookingStore } from '../booking/booking-store';
import { CinemaApi } from '../cinema-api';
import { Screening } from '../cinema.model';
import { formatShowDate } from '../dates';
import { Toast } from '../toast/toast';
import { CouchCell, SeatCell, buildAuditorium, cellLabel, cellSeatIds } from './auditorium';

/** A booking holds at most this many seats; a couch counts as two. */
const MAX_SEATS_PER_BOOKING = 10;

interface SelectionLine {
  row: number;
  seats: string;
}

@Component({
  selector: 'app-seat-selection',
  imports: [MatButtonModule],
  templateUrl: './seat-selection.html',
  styleUrl: './seat-selection.scss',
})
export class SeatSelection {
  private readonly api = inject(CinemaApi);
  private readonly bookingStore = inject(BookingStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(Toast);

  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });

  protected readonly data = resource({
    params: () => this.params().get('id'),
    loader: async ({ params }) => {
      const loaded = await firstValueFrom(this.api.screeningDetails(params ?? ''));
      this.bookingStore.open(loaded.screening.id);
      return loaded;
    },
  });

  /** Seat identifiers of the booking in progress; a selected couch contributes both of its seats. */
  private readonly selectedIds = computed<ReadonlySet<string>>(
    () => new Set(this.bookingStore.booking()?.seats ?? []),
  );

  protected readonly selectedCount = computed(() => this.selectedIds().size);

  protected readonly rows = computed(() => {
    const loaded = this.data.value();
    return loaded ? buildAuditorium(new Set(loaded.screening.occupiedSeats), this.selectedIds()) : [];
  });

  /** One line per row with a selection, in ascending row order; seats in ascending column order. */
  protected readonly selectionLines = computed<SelectionLine[]>(() =>
    this.rows().flatMap((row) => {
      const labels = row.cells.flatMap((cell) =>
        cell.kind !== 'aisle' && cell.state === 'selected' ? [cellLabel(cell)] : [],
      );
      return labels.length > 0 ? [{ row: row.number, seats: labels.join(', ') }] : [];
    }),
  );

  protected readonly legend = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  constructor() {
    // An unknown screening (404, other failure or a malformed id) sends the customer back to the list.
    effect(() => {
      if (this.data.error()) {
        void this.router.navigateByUrl('/');
      }
    });
  }

  protected showDate(screening: Screening): string {
    return formatShowDate(screening.date, screening.time);
  }

  /** Selects or deselects a seat or couch. Unavailable cells ignore the click. */
  protected toggle(cell: SeatCell | CouchCell): void {
    if (cell.state === 'unavailable') {
      return;
    }
    const ids = cellSeatIds(cell);
    const next = new Set(this.selectedIds());

    if (cell.state === 'selected') {
      ids.forEach((id) => next.delete(id));
    } else {
      if (next.size + ids.length > MAX_SEATS_PER_BOOKING) {
        this.toast.show(`Maximum ${MAX_SEATS_PER_BOOKING} seats per booking`);
        return;
      }
      ids.forEach((id) => next.add(id));
    }
    this.bookingStore.setSeats([...next]);
  }

  /** Clears the booking and returns to the movie list. */
  protected cancel(): void {
    this.bookingStore.clear();
    void this.router.navigate(['/']);
  }

  protected continueToSummary(screeningId: number): void {
    if (this.selectedCount() === 0) {
      return;
    }
    void this.router.navigate(['/screenings', screeningId, 'summary']);
  }
}
