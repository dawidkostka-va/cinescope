import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { EMPTY, catchError, map, Observable, switchMap, tap } from 'rxjs';
import { loadBooking, clearBooking, parseScreeningId, saveBooking, updateBooking } from '../booking';
import { CinemaApi } from '../cinema-api';
import { formatShowDate } from '../dates';
import { showToast } from '../toast';
import {
  AuditoriumRow,
  buildAuditorium,
  CouchItem,
  CouchState,
  seatId,
  SeatItem,
  SeatState,
} from './auditorium';

/** A booking holds at most this many seats; a couch counts as two. */
const MAX_SEATS_PER_BOOKING = 10;
const LIMIT_MESSAGE = 'Maximum 10 seats per booking';

interface LoadedScreening {
  id: number;
  subtitle: string;
  occupiedSeats: string[];
}

interface SelectedRowLine {
  row: number;
  seats: string;
}

interface SeatMapView {
  id: number;
  subtitle: string;
  rows: AuditoriumRow[];
  selectedCount: number;
  selectedRows: SelectedRowLine[];
}

const LEGEND: readonly { state: SeatState; label: string }[] = [
  { state: 'available', label: 'Available' },
  { state: 'selected', label: 'Selected' },
  { state: 'unavailable', label: 'Unavailable' },
  { state: 'accessible', label: 'Accessible' },
];

/** One `Row <r>` line per row with a selection; seats in column order, a couch as `<a>-<b>`. */
function selectedRowLines(rows: AuditoriumRow[]): SelectedRowLine[] {
  return rows.flatMap((row) => {
    const seats = row.items.flatMap((item) => {
      if (item.kind === 'seat' && item.state === 'selected') {
        return [`${item.column}`];
      }
      if (item.kind === 'couch' && item.state === 'selected') {
        return [`${item.columnStart}-${item.columnEnd}`];
      }
      return [];
    });
    return seats.length > 0 ? [{ row: row.number, seats: seats.join(', ') }] : [];
  });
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

  /** Bound from the `id` route parameter (see withComponentInputBinding). */
  readonly id = input<string | null>(null);

  readonly legend = LEGEND;

  /** Null while the screening is loading; the redirect to `/` happens when it cannot be loaded. */
  private readonly screening = toSignal(toObservable(this.id).pipe(switchMap((raw) => this.load(raw))), {
    initialValue: null,
  });

  /** Identifiers of the seats selected so far; a couch contributes both of its identifiers. */
  private readonly selectedIds = signal<ReadonlySet<string>>(new Set<string>());

  readonly view = computed<SeatMapView | null>(() => {
    const screening = this.screening();
    if (!screening) {
      return null;
    }
    const selected = this.selectedIds();
    const rows = buildAuditorium(screening.occupiedSeats, selected);
    return {
      id: screening.id,
      subtitle: screening.subtitle,
      rows,
      selectedCount: selected.size,
      selectedRows: selectedRowLines(rows),
    };
  });

  toggleSeat(item: SeatItem): void {
    this.toggle([seatId(item.row, item.column)], item.state);
  }

  toggleCouch(item: CouchItem): void {
    this.toggle([seatId(item.row, item.columnStart), seatId(item.row, item.columnEnd)], item.state);
  }

  cancel(): void {
    clearBooking();
    this.selectedIds.set(new Set<string>());
    void this.router.navigate(['/']);
  }

  goToSummary(id: number): void {
    void this.router.navigate(['/screenings', id, 'summary']);
  }

  private toggle(ids: readonly string[], state: SeatState | CouchState): void {
    if (state === 'unavailable') {
      return;
    }

    const selected = this.selectedIds();
    if (state === 'selected') {
      this.setSelection(new Set([...selected].filter((id) => !ids.includes(id))));
      return;
    }

    if (selected.size + ids.length > MAX_SEATS_PER_BOOKING) {
      showToast(this.snackBar, LIMIT_MESSAGE);
      return;
    }
    this.setSelection(new Set([...selected, ...ids]));
  }

  /** Updates the selection and keeps the booking in sessionStorage in step with it. */
  private setSelection(ids: ReadonlySet<string>): void {
    this.selectedIds.set(ids);
    updateBooking({ seats: [...ids] });
  }

  /**
   * Shows the booking in progress when it belongs to this screening and is unpaid; otherwise starts
   * a new, empty booking for it, discarding the previous one with its form values (section 3.1).
   */
  private startBooking(screeningId: number): void {
    const booking = loadBooking();
    if (booking?.screeningId === screeningId && booking.paidEmail === undefined) {
      this.selectedIds.set(new Set(booking.seats));
      return;
    }
    this.selectedIds.set(new Set());
    saveBooking({ screeningId, seats: [] });
  }

  private load(raw: string | null): Observable<LoadedScreening> {
    const id = parseScreeningId(raw);
    if (id === null) {
      return this.redirectHome();
    }

    return this.api.getScreeningWithMovie(id).pipe(
      map(
        ({ screening }): LoadedScreening => ({
          id: screening.id,
          subtitle: `Show Date: ${formatShowDate(screening.date, screening.time)}`,
          occupiedSeats: screening.occupiedSeats,
        }),
      ),
      tap(({ id }) => this.startBooking(id)),
      catchError(() => this.redirectHome()),
    );
  }

  private redirectHome(): Observable<never> {
    void this.router.navigate(['/']);
    return EMPTY;
  }
}
