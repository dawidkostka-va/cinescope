import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, EMPTY, map, Observable, startWith, switchMap, tap } from 'rxjs';
import { BookingStore } from '../booking';
import { CinemaApi } from '../cinema-api';
import { formatShowDate } from '../dates';
import { Movie, Screening } from '../models';
import { toggleCell, MAX_SEATS_PER_BOOKING, CellDisplayState, displayState, selectionByRow, Selection } from './selection';
import { AuditoriumCell, AuditoriumRow, buildAuditorium } from './auditorium';
import { ToastService } from '../toast';

interface LoadedScreening {
  screening: Screening;
  movie: Movie;
  showDate: string;
  rows: AuditoriumRow[];
}

type SeatMapState = { status: 'loading' } | ({ status: 'loaded' } & LoadedScreening);

const LOADING: SeatMapState = { status: 'loading' };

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
  private readonly toast = inject(ToastService);
  private readonly bookings = inject(BookingStore);

  readonly legendItems: { state: CellDisplayState; label: string }[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  /** Identifiers of the selected seats; a couch contributes both of its identifiers. */
  readonly selected = signal<Selection>(new Set());

  readonly state = toSignal(
    this.route.paramMap.pipe(
      map((params) => Number(params.get('id'))),
      switchMap((id) => {
        this.selected.set(new Set());
        return this.load(id);
      }),
    ),
    { initialValue: LOADING },
  );

  readonly selectedCount = computed(() => this.selected().size);

  readonly selectedRows = computed(() => {
    const current = this.state();
    return current.status === 'loaded' ? selectionByRow(current.rows, this.selected()) : [];
  });

  displayState(cell: AuditoriumCell): CellDisplayState {
    return displayState(cell, this.selected());
  }

  onCellClick(cell: AuditoriumCell): void {
    const current = this.state();
    if (current.status !== 'loaded') {
      return;
    }
    const result = toggleCell(this.selected(), cell);
    if (result.limitExceeded) {
      this.toast.show(`Maximum ${MAX_SEATS_PER_BOOKING} seats per booking`);
      return;
    }
    this.selected.set(result.selected);
    this.bookings.update({ seats: [...result.selected] });
  }

  cancel(): void {
    this.selected.set(new Set());
    this.bookings.clear();
    this.router.navigateByUrl('/');
  }

  continueToSummary(): void {
    const current = this.state();
    if (current.status !== 'loaded' || this.selectedCount() === 0) {
      return;
    }
    this.router.navigate(['/screenings', current.screening.id, 'summary']);
  }

  /**
   * Shows the booking in progress when it belongs to this screening and is unpaid; otherwise
   * replaces it with an empty booking for the screening. Runs once the screening has loaded.
   */
  private resumeBooking(screeningId: number): void {
    const booking = this.bookings.read();
    if (booking?.screeningId === screeningId && booking.paidEmail === undefined) {
      this.selected.set(new Set(booking.seats));
      return;
    }
    this.selected.set(new Set());
    this.bookings.write({ screeningId, seats: [] });
  }

  /** Loads the screening and its movie; any failure redirects to the movie list. */
  private load(id: number): Observable<SeatMapState> {
    return this.api.getScreening(id).pipe(
      switchMap((screening) =>
        this.api.getMovie(screening.movieId).pipe(
          tap(() => this.resumeBooking(id)),
          map(
            (movie): SeatMapState => ({
              status: 'loaded',
              screening,
              movie,
              showDate: formatShowDate(screening.date, screening.time),
              rows: buildAuditorium(screening.occupiedSeats),
            }),
          ),
        ),
      ),
      catchError(() => {
        this.router.navigateByUrl('/');
        return EMPTY;
      }),
      startWith(LOADING),
    );
  }
}
