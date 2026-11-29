import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { map, switchMap } from 'rxjs';
import {
  buildAuditorium,
  CouchView,
  RowView,
  SeatState,
  SeatView,
  seatId,
} from '../auditorium';
import { clearBooking, emptyBooking, loadBooking, saveBooking } from '../booking';
import { CinemaApi } from '../cinema-api';
import { formatShowDate } from '../dates';
import { TOAST_DURATION_MS, ToastMessage } from '../toast';

/** Maximum number of seats in one booking; a couch counts as two. */
const MAX_SEATS = 10;

interface LegendItem {
  state: SeatState;
  label: string;
}

/** One `Row <r>: <seats>` line of the selected-seats panel. */
interface SelectedRow {
  number: number;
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
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  /** The `:id` route parameter, bound by the router. */
  readonly id = input.required<string>();

  /** The screening and its movie, loaded once per screening id. */
  protected readonly data = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) =>
      this.api.screening(id).pipe(
        switchMap((screening) =>
          this.api.movie(screening.movieId).pipe(map((movie) => ({ screening, movie }))),
        ),
      ),
  });

  /** Identifiers of the selected seats; a selected couch contributes both of its seats. */
  protected readonly selected = signal<ReadonlySet<string>>(new Set());

  protected readonly selectedCount = computed(() => this.selected().size);

  protected readonly showDate = computed(() => {
    const loaded = this.data.value();
    return loaded ? formatShowDate(loaded.screening.date, loaded.screening.time) : '';
  });

  protected readonly rows = computed<RowView[]>(() => {
    const loaded = this.data.value();
    return loaded
      ? buildAuditorium(new Set(loaded.screening.occupiedSeats), this.selected())
      : [];
  });

  /** One line per row with a selection, in ascending row order; seats in column order. */
  protected readonly selectedRows = computed<SelectedRow[]>(() =>
    this.rows().flatMap((row) => {
      const parts = [
        ...row.seats
          .filter((seat) => seat.state === 'selected')
          .map((seat) => ({ column: seat.column, label: `${seat.column}` })),
        ...row.couches
          .filter((couch) => couch.state === 'selected')
          .map((couch) => ({ column: couch.start, label: `${couch.start}-${couch.end}` })),
      ].sort((a, b) => a.column - b.column);
      return parts.length > 0
        ? [{ number: row.number, seats: parts.map((part) => part.label).join(', ') }]
        : [];
    }),
  );

  protected readonly legend: LegendItem[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  constructor() {
    // An unknown or unloadable screening sends the customer back to the movie list.
    effect(() => {
      if (this.data.status() === 'error') {
        void this.router.navigate(['/']);
      }
    });

    // The selection of a booking in progress for this screening is restored; any other
    // booking is discarded and a new, empty one starts once the screening has loaded.
    effect(() => {
      const loaded = this.data.value();
      if (!loaded) {
        return;
      }
      const previous = loadBooking();
      const booking =
        previous !== null && previous.screeningId === loaded.screening.id && !previous.paid
          ? previous
          : emptyBooking(loaded.screening.id);
      this.selected.set(new Set(booking.seats));
      saveBooking(booking);
    });
  }

  protected toggleSeat(seat: SeatView): void {
    this.toggle([seatId(seat.row, seat.column)], 1);
  }

  protected toggleCouch(couch: CouchView): void {
    this.toggle([seatId(couch.row, couch.start), seatId(couch.row, couch.end)], 2);
  }

  protected cancel(): void {
    clearBooking();
    this.selected.set(new Set());
    void this.router.navigate(['/']);
  }

  protected goToSummary(): void {
    if (this.selectedCount() > 0) {
      void this.router.navigate(['/screenings', this.id(), 'summary']);
    }
  }

  /**
   * Selects or deselects the seat or couch made of `ids` (`weight` seats). A selection that
   * would take the booking above the limit is ignored and reported by a toast.
   */
  private toggle(ids: string[], weight: number): void {
    const current = this.selected();
    if (ids.some((id) => current.has(id))) {
      this.commit(new Set([...current].filter((id) => !ids.includes(id))));
      return;
    }
    if (this.selectedCount() + weight > MAX_SEATS) {
      this.snackBar.openFromComponent(ToastMessage, {
        data: { message: `Maximum ${MAX_SEATS} seats per booking` },
        duration: TOAST_DURATION_MS,
      });
      return;
    }
    this.commit(new Set([...current, ...ids]));
  }

  /** Shows the new selection and stores it in the booking. */
  private commit(seats: Set<string>): void {
    const screening = this.data.value()?.screening;
    if (!screening) {
      return;
    }
    this.selected.set(seats);
    const booking = loadBooking() ?? emptyBooking(screening.id);
    saveBooking({ ...booking, seats: [...seats] });
  }
}
