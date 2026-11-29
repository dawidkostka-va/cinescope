import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, map, switchMap } from 'rxjs';
import { ApiService } from '../api';
import { BookingItem, BookingService, bookingItems } from '../booking';
import { ScreeningDetails } from '../models';
import { formatPrice } from '../seats';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Summary {
  private readonly api = inject(ApiService);
  private readonly bookings = inject(BookingService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly formatPrice = formatPrice;

  private readonly details = signal<ScreeningDetails | null>(null);

  /** Identifiers of the selected seats, as in the booking. */
  private readonly seats = signal<readonly string[]>([]);

  readonly view = computed(() => {
    const current = this.details();
    if (!current) {
      return null;
    }
    const items = bookingItems(this.seats());
    const total = items.reduce((sum, item) => sum + item.price, 0);
    return {
      screening: current.screening,
      movie: current.movie,
      items,
      totalLine: `Total: ${formatPrice(total)}`,
    };
  });

  constructor() {
    // The booking is guaranteed by the route guard; the seats are read once when the screen opens.
    this.seats.set(this.bookings.read()?.seats ?? []);

    this.route.paramMap
      .pipe(
        map((params) => Number(params.get('id'))),
        switchMap((id) =>
          this.api.getScreeningDetails(id).pipe(
            catchError(() => {
              void this.router.navigate(['/']);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((loaded) => this.details.set(loaded));
  }

  /** Takes the item out of the booking; removing the last one returns to the seat map. */
  remove(item: BookingItem): void {
    const current = this.details();
    if (!current) {
      return;
    }
    const remaining = this.seats().filter((id) => !item.ids.includes(id));
    this.bookings.setSeats(current.screening.id, remaining);
    this.seats.set(remaining);
    if (remaining.length === 0) {
      this.openScreen('seats');
    }
  }

  /** Returns to the seat map with the selection intact. */
  back(): void {
    this.openScreen('seats');
  }

  /** Opens the checkout. */
  confirm(): void {
    this.openScreen('checkout');
  }

  private openScreen(screen: 'seats' | 'checkout'): void {
    const screeningId = this.details()?.screening.id;
    if (screeningId === undefined) {
      return;
    }
    void this.router.navigate(['/screenings', screeningId, screen]);
  }
}
