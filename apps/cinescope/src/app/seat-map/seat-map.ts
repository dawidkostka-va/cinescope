import { Component, computed, effect, inject, resource, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { BookingStore } from '../booking';
import { CinemaApi } from '../cinema-api';
import { formatShowDate } from '../dates';
import { Toast } from '../toast';
import {
  buildAuditorium,
  Cell,
  MAX_SELECTED_SEATS,
  seatIdsOf,
  SeatState,
  summarizeSelection,
} from './auditorium';

interface LegendItem {
  state: SeatState;
  label: string;
}

@Component({
  selector: 'app-seat-map',
  imports: [MatButtonModule],
  templateUrl: './seat-map.html',
  styleUrl: './seat-map.scss',
})
export class SeatMap {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(Toast);
  private readonly booking = inject(BookingStore);
  private readonly paramMap = toSignal(this.route.paramMap, { requireSync: true });

  /** The screening and its movie, loaded once per screening id. */
  protected readonly details = resource({
    params: () => this.paramMap().get('id') ?? '',
    loader: ({ params: id }) => this.api.loadScreening(id),
  });

  /** Seat identifiers chosen by the customer: those of the booking, when it belongs to this screening. */
  private readonly selectedSeats = computed<ReadonlySet<string>>(() => {
    const booking = this.booking.booking();
    const screeningId = this.details.hasValue() ? this.details.value().screening.id : undefined;
    return booking && booking.screeningId === screeningId ? new Set(booking.seats) : new Set();
  });

  protected readonly rows = computed(() =>
    buildAuditorium(this.details.value()?.screening.occupiedSeats ?? [], this.selectedSeats()),
  );

  protected readonly selection = computed(() => summarizeSelection(this.rows()));

  protected readonly showDate = computed(() => {
    const screening = this.details.value()?.screening;
    return screening ? formatShowDate(screening.date, screening.time) : '';
  });

  protected readonly legend: LegendItem[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  constructor() {
    // A screening that cannot be loaded (unknown id or failed request) sends the customer back to the list.
    effect(() => {
      if (this.details.status() === 'error') {
        void this.router.navigateByUrl('/');
      }
    });
    // Once the screening has loaded, its booking is opened: the booking in progress is kept only for this screening.
    effect(() => {
      if (this.details.hasValue()) {
        const screeningId = this.details.value().screening.id;
        untracked(() => this.booking.open(screeningId));
      }
    });
  }

  /** Selects or deselects a seat or couch; a selection that would exceed the limit is ignored with a toast. */
  protected onCellClick(row: number, cell: Cell): void {
    // Occupied seats are drawn as unavailable and cannot be chosen; gaps are not seats at all.
    if (cell.state === undefined || cell.state === 'unavailable') {
      return;
    }
    const ids = seatIdsOf(row, cell);
    const next = new Set(this.selectedSeats());
    if (ids.every((id) => next.has(id))) {
      ids.forEach((id) => next.delete(id));
    } else {
      if (next.size + ids.length > MAX_SELECTED_SEATS) {
        this.toast.show(`Maximum ${MAX_SELECTED_SEATS} seats per booking`);
        return;
      }
      ids.forEach((id) => next.add(id));
    }
    this.booking.setSeats([...next]);
  }

  protected cancel(): void {
    this.booking.clear();
    void this.router.navigateByUrl('/');
  }

  protected continue(): void {
    const id = this.paramMap().get('id');
    if (this.selection().count > 0) {
      void this.router.navigate(['/screenings', id, 'summary']);
    }
  }
}
