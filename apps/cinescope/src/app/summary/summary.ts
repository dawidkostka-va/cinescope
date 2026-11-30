import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, map, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Booking, BookingService } from '../core/booking';
import { SummaryItem, summaryItems, totalLabel } from './summary-items';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(ApiService);
  private readonly bookings = inject(BookingService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** The booking in progress; kept in step with `sessionStorage` as items are removed. */
  private readonly booking = signal<Booking | null>(this.bookings.current());

  readonly items = computed(() => summaryItems(this.booking()?.seats ?? []));
  readonly total = computed(() => totalLabel(this.items()));

  /** Screening and its movie; `null` until loaded. A failed load redirects to `/`. */
  readonly loaded = toSignal(
    this.route.paramMap.pipe(
      map((params) => Number(params.get('id'))),
      switchMap((id) =>
        this.api.getScreeningWithMovie(id).pipe(
          catchError(() => {
            void this.router.navigate(['/']);
            return EMPTY;
          }),
        ),
      ),
    ),
    { initialValue: null },
  );

  remove(item: SummaryItem): void {
    const seats = (this.booking()?.seats ?? []).filter((id) => !item.identifiers.includes(id));
    this.bookings.update({ seats });
    this.booking.set(this.bookings.current());

    const screeningId = this.loaded()?.screening.id;
    if (seats.length === 0 && screeningId !== undefined) {
      void this.router.navigate(['/screenings', screeningId, 'seats']);
    }
  }

  back(): void {
    const screeningId = this.loaded()?.screening.id;
    if (screeningId !== undefined) {
      void this.router.navigate(['/screenings', screeningId, 'seats']);
    }
  }

  confirm(): void {
    const screeningId = this.loaded()?.screening.id;
    if (screeningId !== undefined) {
      void this.router.navigate(['/screenings', screeningId, 'checkout']);
    }
  }
}
