import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, Observable, catchError, map, switchMap } from 'rxjs';
import { CinescopeApi } from '../cinescope-api.service';
import {
  BookedItem,
  bookedItemId,
  formatPrice,
  priceOf,
  readBooking,
  seatDescription,
  sortItems,
  totalOf,
  updateBooking,
} from '../booking/booking';

interface SummaryView {
  screeningId: number;
  title: string;
  dateTime: string;
}

interface SummaryLine {
  id: string;
  item: BookedItem;
  row: number;
  seat: string;
  price: string;
}

@Component({
  selector: 'app-summary',
  imports: [MatButton],
  templateUrl: './summary.component.html',
  styleUrl: './summary.component.scss',
})
export class SummaryComponent {
  private readonly api = inject(CinescopeApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Undefined while loading; a failed load redirects to the movie list. */
  readonly view = toSignal(
    this.route.paramMap.pipe(
      map((params) => params.get('id') ?? ''),
      switchMap((id) => this.load(id)),
    ),
  );

  /** The items of the booking. The route guard guarantees that a booking exists when this opens. */
  private readonly items = signal<BookedItem[]>(readBooking()?.items ?? []);

  readonly lines = computed<SummaryLine[]>(() =>
    sortItems(this.items()).map((item) => ({
      id: bookedItemId(item),
      item,
      row: item.row,
      seat: seatDescription(item),
      price: formatPrice(priceOf(item)),
    })),
  );

  readonly total = computed(() => formatPrice(totalOf(this.items())));

  /** Takes an item out of the booking. Removing the last one returns to the seat map. */
  remove(item: BookedItem): void {
    const view = this.view();
    if (!view) {
      return;
    }
    const id = bookedItemId(item);
    const remaining = this.items().filter((other) => bookedItemId(other) !== id);
    updateBooking({ items: remaining });
    this.items.set(remaining);
    if (remaining.length === 0) {
      this.router.navigate(['/screenings', view.screeningId, 'seats']);
    }
  }

  back(): void {
    const view = this.view();
    if (view) {
      this.router.navigate(['/screenings', view.screeningId, 'seats']);
    }
  }

  confirm(): void {
    const view = this.view();
    if (view) {
      this.router.navigate(['/screenings', view.screeningId, 'checkout']);
    }
  }

  private load(id: string): Observable<SummaryView> {
    return this.api.screening(id).pipe(
      switchMap((screening) =>
        this.api.movie(screening.movieId).pipe(
          map(
            (movie): SummaryView => ({
              screeningId: screening.id,
              title: movie.title,
              dateTime: `${screening.date} ${screening.time}`,
            }),
          ),
        ),
      ),
      catchError(() => {
        this.router.navigateByUrl('/');
        return EMPTY;
      }),
    );
  }
}
