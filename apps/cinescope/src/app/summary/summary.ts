import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { EMPTY, catchError, map, switchMap } from 'rxjs';
import { Api } from '../core/api';
import { BookingStore } from '../core/booking-store';
import { SeatItem } from '../core/models';
import { formatAmount, formatPrice, isCouch, seatLabel, seatPrice, sortSeats, totalPrice } from '../core/seats';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  readonly id = input.required<string>();

  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly store = inject(BookingStore);

  protected readonly data = toSignal(
    toObservable(this.id).pipe(
      switchMap((id) =>
        this.api.screening(id).pipe(
          switchMap((screening) => this.api.movie(screening.movieId).pipe(map((movie) => ({ screening, movie })))),
          catchError(() => this.leave()),
        ),
      ),
    ),
  );

  private readonly seats = computed(() => sortSeats(this.store.booking()?.seats ?? []));

  protected readonly items = computed(() =>
    this.seats().map((item) => ({
      item,
      row: item.row,
      seat: isCouch(item) ? `Couch ${seatLabel(item)}` : seatLabel(item),
      price: formatPrice(seatPrice(item)),
    })),
  );

  protected readonly total = computed(() => formatAmount(totalPrice(this.seats())));

  protected remove(item: SeatItem): void {
    this.store.removeSeat(item);
    if (this.seats().length === 0) {
      this.router.navigate(['/screenings', this.id(), 'seats']);
    }
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.id(), 'seats']);
  }

  protected confirm(): void {
    this.router.navigate(['/screenings', this.id(), 'checkout']);
  }

  private leave(): typeof EMPTY {
    this.router.navigateByUrl('/');
    return EMPTY;
  }
}
