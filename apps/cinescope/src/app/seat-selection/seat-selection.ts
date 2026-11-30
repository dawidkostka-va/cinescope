import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, map, switchMap, tap } from 'rxjs';
import { BookingService } from '../booking';
import { CinemaApi } from '../cinema-api';
import { ScreeningPage, loadScreeningPage } from '../screening-page';
import { Screening } from '../models';
import { formatShowDate } from '../dates';
import { ToastService } from '../toast/toast';
import {
  AuditoriumCell,
  SeatState,
  cellLabel,
  cellSeatIds,
  isCellSelected,
} from './auditorium';

const MAX_SEATS_PER_BOOKING = 10;

/** The state a seat or couch is drawn in: its own state, or `selected` while it is chosen. */
export type DisplayState = SeatState | 'selected';

export interface SelectedRowLine {
  row: number;
  text: string;
}

@Component({
  imports: [MatButtonModule],
  selector: 'app-seat-selection',
  templateUrl: './seat-selection.html',
  styleUrl: './seat-selection.scss',
})
export class SeatSelection {
  private readonly api = inject(CinemaApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly bookingService = inject(BookingService);

  /** Identifiers of the seats chosen so far; a couch contributes both of its seats. */
  readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  readonly selectedCount = computed(() => this.selectedIds().size);

  /** The screening and its movie; an unknown or unloadable screening redirects to `/`. */
  readonly page = toSignal<ScreeningPage | undefined>(
    this.route.paramMap.pipe(
      map((params) => Number(params.get('id'))),
      switchMap((id) =>
        loadScreeningPage(this.api, id).pipe(
          tap((page) => this.resumeBooking(page.screening.id)),
          catchError(() => {
            this.router.navigateByUrl('/', { replaceUrl: true });
            return EMPTY;
          }),
        ),
      ),
    ),
  );

  /** One line per row with a selection, rows in ascending order. */
  readonly selectedRows = computed<SelectedRowLine[]>(() => {
    const selected = this.selectedIds();
    return (this.page()?.rows ?? []).flatMap((row) => {
      const labels = row.cells
        .filter((cell) => isCellSelected(cell, selected))
        .map(cellLabel);
      return labels.length > 0
        ? [{ row: row.number, text: `Row ${row.number}: ${labels.join(', ')}` }]
        : [];
    });
  });

  readonly legendItems: { state: DisplayState; label: string }[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  showDate(screening: Screening): string {
    return formatShowDate(screening.date, screening.time);
  }

  displayState(cell: AuditoriumCell): DisplayState {
    if (cell.state === 'unavailable') {
      return 'unavailable';
    }
    if (isCellSelected(cell, this.selectedIds())) {
      return 'selected';
    }
    return cell.state ?? 'available';
  }

  /** Selects or deselects a seat or couch as a unit; a click over the cap shows a toast. */
  select(cell: AuditoriumCell): void {
    if ((cell.kind !== 'seat' && cell.kind !== 'couch') || cell.state === 'unavailable') {
      return;
    }
    const ids = cellSeatIds(cell);
    const current = this.selectedIds();
    if (isCellSelected(cell, current)) {
      this.setSelection(new Set([...current].filter((id) => !ids.includes(id))));
    } else if (current.size + ids.length > MAX_SEATS_PER_BOOKING) {
      this.toast.show(`Maximum ${MAX_SEATS_PER_BOOKING} seats per booking`);
    } else {
      this.setSelection(new Set([...current, ...ids]));
    }
  }

  /** Clears the booking and returns to the movie list. */
  cancelBooking(): void {
    this.bookingService.clear();
    this.router.navigateByUrl('/');
  }

  /** Opens the summary; does nothing when no seat is selected. */
  continueToSummary(): void {
    const page = this.page();
    if (!page || this.selectedCount() === 0) {
      return;
    }
    this.router.navigateByUrl(`/screenings/${page.screening.id}/summary`);
  }

  /**
   * Shows the booking in progress when it belongs to this screening; otherwise (no booking,
   * another screening, or a paid booking) discards it and starts an empty booking.
   */
  private resumeBooking(screeningId: number): void {
    const booking = this.bookingService.read();
    if (booking?.screeningId === screeningId && booking.paidEmail === undefined) {
      this.selectedIds.set(new Set(booking.seats));
    } else {
      this.selectedIds.set(new Set());
      this.bookingService.write({ screeningId, seats: [] });
    }
  }

  private setSelection(ids: ReadonlySet<string>): void {
    if (this.page() === undefined) {
      return;
    }
    this.selectedIds.set(ids);
    this.bookingService.update({ seats: [...ids] });
  }
}
