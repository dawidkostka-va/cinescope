import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { Movie, Screening } from '../core/models';
import { SeatItem, formatPrice } from '../core/seats';

interface SummaryItem {
  item: SeatItem;
  seat: string;
  price: string;
}

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly booking = inject(BookingService);
  private readonly screeningId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly loaded = signal<{ screening: Screening; movie: Movie } | null>(null);

  protected readonly rows = computed<SummaryItem[]>(() =>
    this.booking.items().map((item) => ({
      item,
      seat:
        item.kind === 'couch'
          ? `Couch ${item.columnStart}-${item.columnEnd}`
          : String(item.columnStart),
      price: `${formatPrice(item.price)} PLN`,
    })),
  );

  protected readonly total = computed(() => `Total: ${formatPrice(this.booking.total())} PLN`);

  constructor() {
    this.api
      .getScreening(this.screeningId)
      .pipe(
        switchMap((screening) =>
          forkJoin({ screening: [screening], movie: this.api.getMovie(screening.movieId) }),
        ),
      )
      .subscribe({
        next: (result) => this.loaded.set(result),
        error: () => this.router.navigateByUrl('/', { replaceUrl: true }),
      });
  }

  protected remove(item: SeatItem): void {
    const seats = this.booking.booking().seats.filter((id) => !item.ids.includes(id));
    this.booking.setSeats(seats);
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
