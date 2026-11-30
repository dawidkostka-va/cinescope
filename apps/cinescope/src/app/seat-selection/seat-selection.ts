import { Component, computed, effect, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, map, Observable, of, startWith, switchMap, tap } from 'rxjs';
import { AUDITORIUM_ROWS, couchState, seatState, SeatState } from '../core/auditorium';
import { BookingStore } from '../core/booking';
import { CinemaApi, loadScreeningWithMovie } from '../core/cinema-api';
import { Movie, Screening } from '../core/cinema.models';
import { formatShowDate } from '../core/dates';
import {
  MAX_SEATS_PER_BOOKING,
  seatCount,
  selectedSeatIds,
  SeatUnit,
  selectionRows,
  toggleUnit,
  unitSeatIds,
} from '../core/selection';
import { Toast } from '../core/toast';

type SeatSelectionState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; screening: Screening; movie: Movie };

type LegendState = 'available' | 'selected' | 'unavailable' | 'accessible';

@Component({
  selector: 'app-seat-selection',
  imports: [MatButtonModule],
  templateUrl: './seat-selection.html',
  styleUrl: './seat-selection.scss',
})
export class SeatSelection {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(Toast);
  private readonly bookings = inject(BookingStore);

  readonly rows = AUDITORIUM_ROWS;
  readonly showDate = formatShowDate;
  readonly legend: readonly { state: LegendState; label: string }[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  private readonly screeningId = computed(() => this.params().get('id') ?? '');

  readonly state = toSignal(
    toObservable(this.screeningId).pipe(
      switchMap((id) => this.load(id)),
      // Once the screening has loaded, its booking in progress is kept or replaced (spec 3.1).
      tap((current) => {
        if (current.status === 'loaded') {
          this.bookings.open(current.screening.id);
        }
      }),
    ),
    { initialValue: { status: 'loading' } as SeatSelectionState },
  );

  /** The seats and couches the customer has selected, in the order they were picked. */
  readonly selection = this.bookings.seats;
  readonly selectedCount = computed(() => seatCount(this.selection()));
  readonly selectedRows = computed(() => selectionRows(this.selection()));
  private readonly selectedIds = computed(() => selectedSeatIds(this.selection()));

  private readonly occupied = computed(() => {
    const current = this.state();
    return new Set(current.status === 'loaded' ? current.screening.occupiedSeats : []);
  });

  constructor() {
    effect(() => {
      if (this.state().status === 'error') {
        void this.router.navigateByUrl('/');
      }
    });
  }

  seatState(row: number, column: number): SeatState {
    return seatState(row, column, this.occupied(), this.selectedIds());
  }

  couchState(
    row: number,
    columnStart: number,
    columnEnd: number,
  ): 'available' | 'selected' | 'unavailable' {
    return couchState(row, columnStart, columnEnd, this.occupied(), this.selectedIds());
  }

  selectSeat(row: number, column: number): void {
    this.select({ row, columnStart: column, columnEnd: column });
  }

  selectCouch(row: number, columnStart: number, columnEnd: number): void {
    this.select({ row, columnStart, columnEnd });
  }

  cancel(): void {
    this.bookings.clear();
    void this.router.navigateByUrl('/');
  }

  proceed(): void {
    if (this.selectedCount() === 0) {
      return;
    }
    void this.router.navigateByUrl(`/screenings/${this.screeningId()}/summary`);
  }

  /** Selects or deselects a unit; sold units are ignored, and the seat cap is enforced. */
  private select(unit: SeatUnit): void {
    if (unitSeatIds(unit).some((id) => this.occupied().has(id))) {
      return;
    }
    const result = toggleUnit(this.selection(), unit);
    if (result.limitExceeded) {
      this.toast.show(`Maximum ${MAX_SEATS_PER_BOOKING} seats per booking`);
      return;
    }
    this.bookings.setSeats(result.units);
  }

  /** Loads the screening and its movie; any failure leads to the redirect above. */
  private load(id: string): Observable<SeatSelectionState> {
    return loadScreeningWithMovie(this.api, id).pipe(
      map((loaded): SeatSelectionState => ({ status: 'loaded', ...loaded })),
      catchError(() => of<SeatSelectionState>({ status: 'error' })),
      startWith<SeatSelectionState>({ status: 'loading' }),
    );
  }
}
