import { Component, computed, inject, input, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../api.service';
import { BookingService } from '../booking/booking.service';
import { Movie, Screening } from '../models';
import { cellPrice, formatPrice } from '../pricing';
import {
  AuditoriumRow,
  CouchCell,
  SeatCell,
  buildAuditorium,
  cellSeatIds,
} from '../seat-selection/auditorium';

/** One ticket in the summary: a seat, or a couch that is booked as a whole. */
interface SummaryItem {
  /** Identifiers of the seats the ticket covers: one for a seat, two for a couch. */
  seatIds: string[];
  row: number;
  /** Column number of a seat, or `Couch <a>-<b>` for a couch. */
  description: string;
  /** Price in PLN. */
  price: number;
}

type SummaryState =
  | { status: 'loading' }
  | { status: 'failed' }
  | {
      status: 'loaded';
      movie: Movie;
      screening: Screening;
      rows: AuditoriumRow[];
    };

@Component({
  selector: 'app-summary',
  imports: [MatButton],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly booking = inject(BookingService);

  /** The `:id` route parameter, bound by `withComponentInputBinding()`. */
  readonly id = input.required<string>();

  /** Identifiers of the seats in the booking. Removing a ticket takes its seats out. */
  private readonly selected = signal<ReadonlySet<string>>(new Set(this.booking.current()?.seats ?? []));

  protected readonly state = toSignal(
    toObservable(this.id).pipe(
      switchMap((id) =>
        this.api.getScreening(Number(id)).pipe(
          switchMap((screening) =>
            this.api.getMovie(screening.movieId).pipe(map((movie) => ({ screening, movie }))),
          ),
          map(
            ({ screening, movie }): SummaryState => ({
              status: 'loaded',
              movie,
              screening,
              rows: buildAuditorium(screening.occupiedSeats),
            }),
          ),
          startWith<SummaryState>({ status: 'loading' }),
          catchError(() => {
            void this.router.navigate(['/'], { replaceUrl: true });
            return of<SummaryState>({ status: 'failed' });
          }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as SummaryState },
  );

  /** Tickets in the booking, ordered by row and then by column. */
  protected readonly items = computed<SummaryItem[]>(() => {
    const current = this.state();
    if (current.status !== 'loaded') {
      return [];
    }
    const selected = this.selected();
    return current.rows.flatMap((row) =>
      row.cells
        .filter((cell): cell is SeatCell | CouchCell => cell.kind === 'seat' || cell.kind === 'couch')
        .filter((cell) => cellSeatIds(row.number, cell).every((id) => selected.has(id)))
        .map((cell) => ({
          seatIds: cellSeatIds(row.number, cell),
          row: row.number,
          description:
            cell.kind === 'couch' ? `Couch ${cell.columnStart}-${cell.columnEnd}` : String(cell.column),
          price: cellPrice(row.number, cell),
        })),
    );
  });

  protected readonly total = computed(() => this.items().reduce((sum, item) => sum + item.price, 0));

  protected readonly formatPrice = formatPrice;

  /** Takes a ticket out of the booking. Removing the last one opens the seat map. */
  protected remove(item: SummaryItem): void {
    const remaining = new Set([...this.selected()].filter((id) => !item.seatIds.includes(id)));
    this.selected.set(remaining);
    this.booking.save({ ...this.booking.current(), screeningId: Number(this.id()), seats: [...remaining] });
    if (remaining.size === 0) {
      void this.router.navigate(['/screenings', this.id(), 'seats']);
    }
  }

  /** `Back` returns to the seat map with the selection intact. */
  protected back(): void {
    void this.router.navigate(['/screenings', this.id(), 'seats']);
  }

  /** `Confirm` opens the checkout. */
  protected confirm(): void {
    void this.router.navigate(['/screenings', this.id(), 'checkout']);
  }
}
