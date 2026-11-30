import { Component, computed, effect, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, map, Observable, of, startWith, switchMap } from 'rxjs';
import { BookingStore } from '../core/booking';
import { CinemaApi, loadScreeningWithMovie, ScreeningWithMovie } from '../core/cinema-api';
import { isCouch, sameUnit, SeatUnit, sortUnits } from '../core/selection';
import { formatPrice, totalPrice, unitPrice } from '../core/pricing';

type SummaryState =
  { status: 'loading' } | { status: 'error' } | ({ status: 'loaded' } & ScreeningWithMovie);

/** The seat description of a summary item: its column, or `Couch <a>-<b>` (spec 6). */
function ticketSeat(unit: SeatUnit): string {
  return isCouch(unit) ? `Couch ${unit.columnStart}-${unit.columnEnd}` : `${unit.columnStart}`;
}

@Component({
  selector: 'app-ticket-summary',
  imports: [MatButtonModule],
  templateUrl: './ticket-summary.html',
  styleUrl: './ticket-summary.scss',
})
export class TicketSummary {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly bookings = inject(BookingStore);

  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  private readonly screeningId = computed(() => this.params().get('id') ?? '');

  readonly state = toSignal(toObservable(this.screeningId).pipe(switchMap((id) => this.load(id))), {
    initialValue: { status: 'loading' } as SummaryState,
  });

  /** One item per selected seat or couch, ordered by row and then by column. */
  readonly items = computed(() =>
    sortUnits(this.bookings.seats()).map((unit) => ({
      key: `${unit.row}-${unit.columnStart}`,
      unit,
      row: unit.row,
      seat: ticketSeat(unit),
      price: formatPrice(unitPrice(unit)),
    })),
  );

  readonly total = computed(() => formatPrice(totalPrice(this.bookings.seats())));

  constructor() {
    effect(() => {
      if (this.state().status === 'error') {
        void this.router.navigateByUrl('/');
      }
    });
  }

  /** Takes the unit out of the booking; removing the last one returns to the seat map. */
  remove(unit: SeatUnit): void {
    const remaining = this.bookings.seats().filter((seat) => !sameUnit(seat, unit));
    this.bookings.setSeats(remaining);
    if (remaining.length === 0) {
      void this.router.navigateByUrl(`/screenings/${this.screeningId()}/seats`);
    }
  }

  back(): void {
    void this.router.navigateByUrl(`/screenings/${this.screeningId()}/seats`);
  }

  confirm(): void {
    void this.router.navigateByUrl(`/screenings/${this.screeningId()}/checkout`);
  }

  /** Loads the screening and its movie; any failure leads to the redirect above. */
  private load(id: string): Observable<SummaryState> {
    return loadScreeningWithMovie(this.api, id).pipe(
      map((loaded): SummaryState => ({ status: 'loaded', ...loaded })),
      catchError(() => of<SummaryState>({ status: 'error' })),
      startWith<SummaryState>({ status: 'loading' }),
    );
  }
}
