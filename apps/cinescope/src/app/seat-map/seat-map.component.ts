import { Component, computed, inject, linkedSignal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, Observable, catchError, map, switchMap } from 'rxjs';
import { CinescopeApi } from '../cinescope-api.service';
import { Booking, clearBooking, readBooking, updateBooking, writeBooking } from '../booking/booking';
import { formatShowDate, parseIsoDate } from '../dates';
import { ToastService } from '../toast/toast';
import { AuditoriumRow, buildAuditorium, SeatState } from './auditorium';
import {
  MAX_SEATS,
  SelectableCell,
  Selection,
  SelectedChoice,
  seatCount,
  seatWeight,
  selectionFromItems,
  selectionKey,
  summarizeSelection,
  toBookedItem,
} from './selection';

interface SeatMapView {
  screeningId: number;
  showDate: string;
  rows: AuditoriumRow[];
  /** The selection of the booking in progress, restored when it belongs to this screening. */
  selection: Selection;
}

/** The state a seat or couch is drawn in: its own state, or `selected` while it is selected. */
export type SeatDisplayState = SeatState | 'selected';

export interface LegendEntry {
  state: SeatDisplayState;
  label: string;
}

@Component({
  selector: 'app-seat-map',
  imports: [MatButton],
  templateUrl: './seat-map.component.html',
  styleUrl: './seat-map.component.scss',
})
export class SeatMapComponent {
  private readonly api = inject(CinescopeApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toasts = inject(ToastService);

  readonly legend: readonly LegendEntry[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  /** Undefined while loading; a failed load redirects to the movie list. */
  readonly view = toSignal(
    this.route.paramMap.pipe(
      map((params) => params.get('id') ?? ''),
      switchMap((id) => this.load(id)),
    ),
  );

  readonly selection = linkedSignal<Selection>(() => this.view()?.selection ?? new Map());
  readonly summary = computed(() => summarizeSelection(this.selection()));
  readonly canContinue = computed(() => seatCount(this.selection()) > 0);

  displayState(row: number, cell: SelectableCell): SeatDisplayState {
    return this.selection().has(selectionKey(row, cell)) ? 'selected' : cell.state;
  }

  /** Selects or deselects a seat or couch. Unavailable ones are ignored. */
  toggle(row: number, cell: SelectableCell): void {
    const view = this.view();
    if (!view || cell.state === 'unavailable') {
      return;
    }
    const key = selectionKey(row, cell);
    const current = this.selection();
    const next = new Map(current);
    if (current.has(key)) {
      next.delete(key);
    } else {
      if (seatCount(current) + seatWeight(cell) > MAX_SEATS) {
        this.toasts.show(`Maximum ${MAX_SEATS} seats per booking`);
        return;
      }
      next.set(key, { row, cell } satisfies SelectedChoice);
    }
    this.selection.set(next);
    updateBooking({ items: [...next.values()].map(toBookedItem) });
  }

  /** Clears the booking and returns to the movie list. */
  cancel(): void {
    clearBooking();
    this.router.navigateByUrl('/');
  }

  /** Opens the summary. Does nothing without a selected seat. */
  continueToSummary(): void {
    const view = this.view();
    if (!view || !this.canContinue()) {
      return;
    }
    this.router.navigate(['/screenings', view.screeningId, 'summary']);
  }

  private load(id: string): Observable<SeatMapView> {
    return this.api.screening(id).pipe(
      switchMap((screening) => {
        const date = parseIsoDate(screening.date);
        if (!date) {
          throw new Error(`Invalid date for screening ${screening.id}`);
        }
        return this.api.movie(screening.movieId).pipe(
          map((): SeatMapView => {
            const rows = buildAuditorium(screening.occupiedSeats);
            // A booking for another screening, or a paid one, is discarded; this screening starts with its own.
            const stored = readBooking();
            const booking: Booking =
              stored?.screeningId === screening.id && stored.paidEmail === undefined
                ? stored
                : { screeningId: screening.id, items: [] };
            writeBooking(booking);
            return {
              screeningId: screening.id,
              showDate: formatShowDate(date, screening.time),
              rows,
              selection: selectionFromItems(booking.items, rows),
            };
          }),
        );
      }),
      catchError(() => {
        this.router.navigateByUrl('/');
        return EMPTY;
      }),
    );
  }
}
