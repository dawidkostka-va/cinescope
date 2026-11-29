import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../api.service';
import { BookingService } from '../booking.service';
import { Movie, Screening } from '../models';
import { BookedItem, formatAmount, formatPrice, toItems, totalOf } from '../seating';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly bookingService = inject(BookingService);
  private readonly screeningId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly data = signal<{ screening: Screening; movie: Movie } | null>(null);
  protected readonly items = computed(() => toItems(this.bookingService.booking()?.seats ?? []));
  protected readonly total = computed(() => formatAmount(totalOf(this.items())));
  protected readonly formatPrice = formatPrice;

  constructor() {
    this.api
      .loadScreeningWithMovie(this.screeningId)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (result) => this.data.set(result),
        error: () => this.router.navigate(['/']),
      });
  }

  protected seatText(item: BookedItem): string {
    return item.couch ? `Couch ${item.columnStart}-${item.columnEnd}` : String(item.columnStart);
  }

  protected remove(item: BookedItem): void {
    const seats = (this.bookingService.booking()?.seats ?? []).filter((id) => !item.ids.includes(id));
    this.bookingService.setSeats(seats);
    if (seats.length === 0) {
      this.router.navigate(['/screenings', this.screeningId, 'seats']);
    }
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.screeningId, 'seats']);
  }

  protected confirm(): void {
    this.router.navigate(['/screenings', this.screeningId, 'checkout']);
  }
}
