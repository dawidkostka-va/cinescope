import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, Observable, catchError, map, switchMap, tap } from 'rxjs';
import { ApiService, LoadedScreening } from '../core/api.service';
import { BookingService, seatMapBooking } from '../core/booking';
import { formatShowDate } from '../core/dates';
import { ToastService } from '../core/toast';
import { AuditoriumRow, SeatUnit, buildAuditorium } from './auditorium';
import { DisplayState, displayState, selectedRowLines, toggleUnit } from './selection';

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
  private readonly api = inject(ApiService);
  private readonly bookings = inject(BookingService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly legendItems = LEGEND_ITEMS;

  /** Identifiers of the selected seats; a selected couch contributes both of its identifiers. */
  readonly selected = signal<ReadonlySet<string>>(new Set());

  readonly selectedCount = computed(() => this.selected().size);

  /** Screening and its movie, loaded once per opened screening; `null` until loaded. */
  private readonly loaded = toSignal(
    this.route.paramMap.pipe(
      map((params) => Number(params.get('id'))),
      tap(() => this.selected.set(new Set())),
      switchMap((id) => this.load(id)),
    ),
    { initialValue: null },
  );

  readonly showDate = computed(() => {
    const current = this.loaded();
    return current ? formatShowDate(current.screening.date, current.screening.time) : '';
  });

  readonly rows = computed<AuditoriumRow[] | null>(() => {
    const current = this.loaded();
    return current ? buildAuditorium(current.screening.occupiedSeats) : null;
  });

  readonly selectionLines = computed(() => {
    const auditorium = this.rows();
    return auditorium ? selectedRowLines(auditorium, this.selected()) : [];
  });

  stateOf(unit: SeatUnit): DisplayState {
    return displayState(unit, this.selected());
  }

  onUnitClick(unit: SeatUnit): void {
    const result = toggleUnit(this.selected(), unit);
    if (result.limitReached) {
      this.toast.show('Maximum 10 seats per booking');
      return;
    }
    this.selected.set(result.selected);
    this.bookings.update({ seats: [...result.selected] });
  }

  /** `Cancel` clears the booking and opens `/`. */
  cancel(): void {
    this.bookings.clear();
    void this.router.navigate(['/']);
  }

  /** `Continue` opens the summary; it does nothing without a selected seat. */
  openSummary(): void {
    const current = this.loaded();
    if (current && this.selectedCount() > 0) {
      void this.router.navigate(['/screenings', current.screening.id, 'summary']);
    }
  }

  private load(id: number): Observable<LoadedScreening> {
    return this.api.getScreeningWithMovie(id).pipe(
      tap(({ screening }) => {
        // Resume the booking in progress for this screening; otherwise start an empty one.
        const booking = seatMapBooking(this.bookings.current(), screening.id);
        this.bookings.save(booking);
        this.selected.set(new Set(booking.seats));
      }),
      catchError(() => {
        void this.router.navigate(['/']);
        return EMPTY;
      }),
    );
  }
}
