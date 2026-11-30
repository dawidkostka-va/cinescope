import { Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { map, tap } from 'rxjs';
import { Api } from '../api';
import { Booking, loadBooking, clearBooking, saveBooking } from '../booking';
import { formatShowDate } from '../dates';
import { showToast } from '../toast/toast';
import {
  buildAuditorium,
  CouchCell,
  LEFT_AISLE_TRACK,
  LEFT_LABEL_TRACK,
  RIGHT_AISLE_TRACK,
  RIGHT_LABEL_TRACK,
  seatId,
  SeatCell,
  SeatState,
} from './auditorium';

/** Maximum number of seats in one booking; a couch counts as 2. */
export const MAX_SEATS = 10;

/** The state a seat or couch is drawn with (`data-state`). */
export type DisplayState = 'available' | 'selected' | 'unavailable' | 'accessible';

export const LEGEND_ITEMS: readonly { state: DisplayState; label: string }[] = [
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
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id') ?? '')),
    { requireSync: true },
  );

  /** Identifiers of the selected seats; a selected couch holds both of its identifiers. */
  private readonly selected = signal<ReadonlySet<string>>(new Set());

  readonly legendItems = LEGEND_ITEMS;
  readonly selectedCount = computed(() => this.selected().size);

  /** The selected-seats panel: one line per row with a selection, in ascending order. */
  readonly selectedRows = computed(() => {
    const selected = this.selected();
    return (this.auditorium() ?? []).flatMap((row) => {
      const parts = [
        ...row.seats
          .filter((seat) => selected.has(seatId(row.number, seat.column)))
          .map((seat) => ({ column: seat.column, label: `${seat.column}` })),
        ...row.couches
          .filter((couch) => selected.has(seatId(row.number, couch.columnStart)))
          .map((couch) => ({ column: couch.columnStart, label: `${couch.columnStart}-${couch.columnEnd}` })),
      ].sort((a, b) => a.column - b.column);
      return parts.length > 0
        ? [{ row: row.number, seats: parts.map((part) => part.label).join(', ') }]
        : [];
    });
  });

  readonly tracks = {
    leftLabel: LEFT_LABEL_TRACK,
    rightLabel: RIGHT_LABEL_TRACK,
    leftAisle: LEFT_AISLE_TRACK,
    rightAisle: RIGHT_AISLE_TRACK,
  };

  /** The screening and its movie; a failure to load either redirects to `/`. */
  readonly data = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) =>
      this.api.getScreeningWithMovie(id).pipe(tap(({ screening }) => this.openBooking(screening.id))),
  });

  readonly showDate = computed(() => {
    const loaded = this.data.value();
    return loaded ? formatShowDate(loaded.screening.date, loaded.screening.time) : null;
  });

  readonly auditorium = computed(() => {
    const loaded = this.data.value();
    return loaded ? buildAuditorium(new Set(loaded.screening.occupiedSeats)) : null;
  });

  /** The state drawn for a seat: a selected seat shows as selected, an occupied one as unavailable. */
  seatState(seat: SeatCell): DisplayState {
    return this.displayState(seat.row, seat.column, seat.state);
  }

  couchState(couch: CouchCell): DisplayState {
    return this.displayState(couch.row, couch.columnStart, couch.state);
  }

  toggleSeat(seat: SeatCell): void {
    this.toggle(seat.state, [seatId(seat.row, seat.column)]);
  }

  /** A couch is always selected or deselected as a whole, both of its seats together. */
  toggleCouch(couch: CouchCell): void {
    this.toggle(couch.state, [
      seatId(couch.row, couch.columnStart),
      seatId(couch.row, couch.columnEnd),
    ]);
  }

  private displayState(row: number, column: number, base: SeatState): DisplayState {
    if (base === 'unavailable') {
      return 'unavailable';
    }
    return this.selected().has(seatId(row, column)) ? 'selected' : base;
  }

  /** Deselects the given seats if they are all selected; otherwise selects them unless the limit would be exceeded. */
  private toggle(state: SeatState, ids: string[]): void {
    if (state === 'unavailable') {
      return;
    }
    const selected = this.selected();
    if (ids.every((id) => selected.has(id))) {
      this.setSelected(new Set([...selected].filter((id) => !ids.includes(id))));
    } else if (selected.size + ids.length > MAX_SEATS) {
      showToast(this.snackBar, `Maximum ${MAX_SEATS} seats per booking`);
    } else {
      this.setSelected(new Set([...selected, ...ids]));
    }
  }

  /**
   * Opens the booking in progress when it belongs to this screening and is unpaid; otherwise
   * (no booking, another screening, or a paid booking) starts an empty one (section 3.1).
   */
  private openBooking(screeningId: number): void {
    const booking = loadBooking();
    const inProgress = booking?.screeningId === screeningId && !booking.paid;
    const current: Booking = inProgress ? booking : { screeningId, seats: [] };
    saveBooking(current);
    this.selected.set(new Set(current.seats));
  }

  /** Updates the selection and keeps the booking in `sessionStorage` in step with it. */
  private setSelected(seats: Set<string>): void {
    this.selected.set(seats);
    const loaded = this.data.value();
    if (loaded) {
      saveBooking({ ...loadBooking(), screeningId: loaded.screening.id, seats: [...seats] });
    }
  }

  /** `Cancel` clears the booking and returns to the movie list. */
  cancel(): void {
    clearBooking();
    void this.router.navigateByUrl('/');
  }

  /** `Continue` moves on to the summary; it does nothing when no seat is selected. */
  goToSummary(): void {
    if (this.selectedCount() === 0) {
      return;
    }
    void this.router.navigateByUrl(`/screenings/${this.id()}/summary`);
  }

  constructor() {
    effect(() => {
      if (this.data.error()) {
        void this.router.navigateByUrl('/');
      }
    });
  }
}
