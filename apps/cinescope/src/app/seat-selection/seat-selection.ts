import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, Observable, catchError, map, switchMap, tap } from 'rxjs';
import { BookingStore } from '../booking/booking';
import { CinemaApi, ScreeningWithMovie } from '../cinema-api';
import { formatShowDate } from '../dates';
import { Toaster } from '../toast/toast';
import { AuditoriumRow, buildAuditorium, CouchCell, SeatCell, SeatState } from './auditorium';
import { columnLabelOf, isSelected, MAX_SEATS_PER_BOOKING, SelectableCell, seatIdsOf } from './selection';

/** The state a seat or couch is painted with: its own state, or `selected`. */
export type DisplayState = SeatState | 'selected';

interface SelectedRow {
  row: number;
  columns: string;
}

const LEGEND: readonly { state: DisplayState; label: string }[] = [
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
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(CinemaApi);
  private readonly toaster = inject(Toaster);
  private readonly store = inject(BookingStore);

  protected readonly legend = LEGEND;

  /** Identifiers of the selected seats; a couch contributes both of its identifiers. */
  private readonly selected = signal<ReadonlySet<string>>(new Set());

  protected readonly selectedCount = computed(() => this.selected().size);

  private readonly loaded = toSignal(
    this.route.paramMap.pipe(
      map((params) => Number(params.get('id'))),
      switchMap((id) => this.loadScreening(id)),
    ),
    { initialValue: null },
  );

  protected readonly seatMap = computed(() => {
    const loaded = this.loaded();
    if (loaded === null) {
      return null;
    }
    const { screening } = loaded;
    return {
      showDate: formatShowDate(screening.date, screening.time),
      rows: buildAuditorium(new Set(screening.occupiedSeats)),
    };
  });

  /** The selected rows in ascending order, each with its seats in ascending column order. */
  protected readonly selectedRows = computed((): SelectedRow[] => {
    const map = this.seatMap();
    if (map === null) {
      return [];
    }
    const selected = this.selected();
    return map.rows.flatMap((row: AuditoriumRow) => {
      const columns = row.cells.flatMap((cell) =>
        cell.kind !== 'aisle' && isSelected(cell, selected) ? [columnLabelOf(cell)] : [],
      );
      return columns.length > 0 ? [{ row: row.row, columns: columns.join(', ') }] : [];
    });
  });

  protected displayState(cell: SeatCell | CouchCell): DisplayState {
    return isSelected(cell, this.selected()) ? 'selected' : cell.state;
  }

  /** Selects or deselects a seat or couch; a selection that would exceed the cap is ignored with a toast. */
  protected onCellClick(cell: SelectableCell): void {
    if (cell.state === 'unavailable') {
      return;
    }
    const current = this.selected();
    const ids = seatIdsOf(cell);
    if (isSelected(cell, current)) {
      this.updateSelection(new Set([...current].filter((id) => !ids.includes(id))));
    } else if (current.size + ids.length > MAX_SEATS_PER_BOOKING) {
      this.toaster.show(`Maximum ${MAX_SEATS_PER_BOOKING} seats per booking`);
    } else {
      this.updateSelection(new Set([...current, ...ids]));
    }
  }

  /** Clears the booking and returns to the movie list. */
  protected onCancel(): void {
    this.store.clear();
    void this.router.navigate(['/']);
  }

  /** Opens the summary; does nothing when no seat is selected. */
  protected onContinue(): void {
    const loaded = this.loaded();
    if (loaded === null || this.selectedCount() === 0) {
      return;
    }
    void this.router.navigate(['/screenings', loaded.screening.id, 'summary']);
  }

  private updateSelection(next: ReadonlySet<string>): void {
    const loaded = this.loaded();
    if (loaded === null) {
      return;
    }
    this.selected.set(next);
    this.store.update({ seats: [...next] });
  }

  /** Restores the booking in progress when it belongs to this screening; otherwise (none, another screening or paid) starts an empty booking for it. */
  private startBooking(screeningId: number): void {
    const booking = this.store.get();
    if (booking !== null && booking.screeningId === screeningId && booking.paidEmail === undefined) {
      this.selected.set(new Set(booking.seats));
    } else {
      this.selected.set(new Set());
      this.store.set({ screeningId, seats: [] });
    }
  }

  private loadScreening(id: number): Observable<ScreeningWithMovie> {
    return this.api.getScreeningWithMovie(id).pipe(
      tap(({ screening }) => this.startBooking(screening.id)),
      catchError(() => {
        void this.router.navigate(['/']);
        return EMPTY;
      }),
    );
  }
}
