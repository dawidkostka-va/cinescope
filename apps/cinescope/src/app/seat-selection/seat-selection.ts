import { Component, computed, inject, input, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, map, of, startWith, switchMap, tap } from 'rxjs';
import { ApiService } from '../api.service';
import { BookingService } from '../booking/booking.service';
import { formatShowDate } from '../dates';
import { Movie, Screening } from '../models';
import { ToastService } from '../toast/toast.service';
import {
  AuditoriumRow,
  CouchCell,
  SeatCell,
  buildAuditorium,
  cellSeatIds,
} from './auditorium';

/** Most seats one booking can hold; a couch counts as two. */
const MAX_SELECTED_SEATS = 10;

/** The state a seat or couch is painted with (section 5.3). */
export type DisplayState = 'available' | 'selected' | 'unavailable' | 'accessible';

type SelectableCell = SeatCell | CouchCell;

/** One line of the selected-seats panel. */
interface SelectedRowLine {
  row: number;
  seats: string;
}

type SeatSelectionState =
  | { status: 'loading' }
  | { status: 'failed' }
  | {
      status: 'loaded';
      movie: Movie;
      screening: Screening;
      showDate: string;
      rows: AuditoriumRow[];
    };

/** Whether every seat the cell occupies is in the selection; a couch is selected as a whole. */
function isSelected(row: number, cell: SelectableCell, selected: ReadonlySet<string>): boolean {
  return cellSeatIds(row, cell).every((id) => selected.has(id));
}

/** Column number of a seat, or `<a>-<b>` for a couch. */
function cellLabel(cell: SelectableCell): string {
  return cell.kind === 'couch' ? `${cell.columnStart}-${cell.columnEnd}` : String(cell.column);
}

@Component({
  selector: 'app-seat-selection',
  imports: [MatButton],
  templateUrl: './seat-selection.html',
  styleUrl: './seat-selection.scss',
})
export class SeatSelection {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly booking = inject(BookingService);

  /** The `:id` route parameter, bound by `withComponentInputBinding()`. */
  readonly id = input.required<string>();

  /** Identifiers of the seats currently selected. A selected couch contributes both of its seats. */
  protected readonly selected = signal<ReadonlySet<string>>(new Set());

  protected readonly state = toSignal(
    toObservable(this.id).pipe(
      switchMap((id) =>
        this.api.getScreening(Number(id)).pipe(
          switchMap((screening) =>
            this.api.getMovie(screening.movieId).pipe(map((movie) => ({ screening, movie }))),
          ),
          tap(({ screening }) => this.openBooking(screening.id)),
          map(
            ({ screening, movie }): SeatSelectionState => ({
              status: 'loaded',
              movie,
              screening,
              showDate: formatShowDate(screening.date, screening.time),
              rows: buildAuditorium(screening.occupiedSeats),
            }),
          ),
          startWith<SeatSelectionState>({ status: 'loading' }),
          catchError(() => {
            void this.router.navigate(['/'], { replaceUrl: true });
            return of<SeatSelectionState>({ status: 'failed' });
          }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as SeatSelectionState },
  );

  protected readonly selectedCount = computed(() => this.selected().size);

  /** One line per row that has a selection, in ascending row order. */
  protected readonly selectedRows = computed<SelectedRowLine[]>(() => {
    const current = this.state();
    if (current.status !== 'loaded') {
      return [];
    }
    const selected = this.selected();
    return current.rows.flatMap((row) => {
      const seats = row.cells
        .filter((cell): cell is SelectableCell => cell.kind === 'seat' || cell.kind === 'couch')
        .filter((cell) => isSelected(row.number, cell, selected))
        .map(cellLabel);
      return seats.length > 0 ? [{ row: row.number, seats: seats.join(', ') }] : [];
    });
  });

  protected readonly legend: { state: DisplayState; label: string }[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  /** The colour state of a cell: selection takes precedence over the cell's own state. */
  protected displayState(row: AuditoriumRow, cell: SelectableCell): DisplayState {
    return isSelected(row.number, cell, this.selected()) ? 'selected' : cell.state;
  }

  /** Selects or deselects a seat or couch. Unavailable cells ignore clicks. */
  protected toggle(row: AuditoriumRow, cell: SelectableCell): void {
    if (cell.state === 'unavailable') {
      return;
    }
    const selected = this.selected();
    const ids = cellSeatIds(row.number, cell);

    if (isSelected(row.number, cell, selected)) {
      this.updateSelection(new Set([...selected].filter((id) => !ids.includes(id))));
    } else if (selected.size + ids.length > MAX_SELECTED_SEATS) {
      this.toast.show('Maximum 10 seats per booking');
    } else {
      this.updateSelection(new Set([...selected, ...ids]));
    }
  }

  /** `Cancel` clears the booking and returns to the movie list. */
  protected cancel(): void {
    this.booking.clear();
    this.selected.set(new Set());
    void this.router.navigate(['/']);
  }

  /** `Continue` opens the summary. It does nothing when no seat is selected. */
  protected continueToSummary(): void {
    if (this.selectedCount() === 0) {
      return;
    }
    void this.router.navigate(['/screenings', this.id(), 'summary']);
  }

  /**
   * Opens the booking for a screening: keeps the booking in progress when it belongs to this
   * screening, or starts an empty one (section 3.1).
   */
  private openBooking(screeningId: number): void {
    const existing = this.booking.current();
    if (existing?.screeningId === screeningId && existing.paidEmail === undefined) {
      this.selected.set(new Set(existing.seats));
      return;
    }
    this.selected.set(new Set());
    this.booking.save({ screeningId, seats: [] });
  }

  private updateSelection(seats: ReadonlySet<string>): void {
    this.selected.set(seats);
    this.booking.save({ ...this.booking.current(), screeningId: Number(this.id()), seats: [...seats] });
  }
}
