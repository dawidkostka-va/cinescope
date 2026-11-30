import { Component, computed, effect, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { BookingStore } from '../booking';
import { CinemaApi } from '../cinema-api';
import { formatPrice, priceOf } from '../pricing';
import { Cell, selectedItems, seatIdsOf } from '../seat-map/auditorium';

/** One ticket of the summary: a seat or a couch of the booking. */
interface SummaryItem {
  key: string;
  row: number;
  /** Seat identifiers the ticket covers; a couch has two. */
  seatIds: string[];
  /** Column number of a seat, or `Couch <a>-<b>`. */
  seat: string;
  price: string;
}

function describeSeat(cell: Cell): string {
  return cell.kind === 'couch' ? `Couch ${cell.column}-${cell.columnEnd}` : `${cell.column}`;
}

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(CinemaApi);
  private readonly booking = inject(BookingStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly paramMap = toSignal(this.route.paramMap, { requireSync: true });

  /** The screening and its movie, loaded once per screening id. */
  protected readonly details = resource({
    params: () => this.paramMap().get('id') ?? '',
    loader: ({ params: id }) => this.api.loadScreening(id),
  });

  protected readonly title = computed(() =>
    this.details.hasValue() ? this.details.value().movie.title : '',
  );

  /** `<ISO date> <time>` of the screening. */
  protected readonly dateTime = computed(() => {
    if (!this.details.hasValue()) {
      return '';
    }
    const { date, time } = this.details.value().screening;
    return `${date} ${time}`;
  });

  /** The tickets of the booking, ordered by row and then by column. */
  protected readonly items = computed<SummaryItem[]>(() => {
    const seats = new Set(this.booking.booking()?.seats ?? []);
    return selectedItems(seats).map(({ row, cell }) => ({
      key: `${row}-${cell.column}`,
      row,
      seatIds: seatIdsOf(row, cell),
      seat: describeSeat(cell),
      price: formatPrice(priceOf(row, cell)),
    }));
  });

  protected readonly total = computed(() => {
    const sum = selectedItems(new Set(this.booking.booking()?.seats ?? [])).reduce(
      (amount, { row, cell }) => amount + priceOf(row, cell),
      0,
    );
    return formatPrice(sum);
  });

  constructor() {
    // A screening that cannot be loaded sends the customer back to the list.
    effect(() => {
      if (this.details.status() === 'error') {
        void this.router.navigateByUrl('/');
      }
    });
  }

  /** Takes a ticket out of the booking; removing the last one returns to the seat map. */
  protected remove(item: SummaryItem): void {
    const removed = new Set(item.seatIds);
    const seats = (this.booking.booking()?.seats ?? []).filter((id) => !removed.has(id));
    this.booking.setSeats(seats);
    if (seats.length === 0) {
      void this.router.navigate(['/screenings', this.paramMap().get('id'), 'seats']);
    }
  }

  protected back(): void {
    void this.router.navigate(['/screenings', this.paramMap().get('id'), 'seats']);
  }

  protected confirm(): void {
    void this.router.navigate(['/screenings', this.paramMap().get('id'), 'checkout']);
  }
}
