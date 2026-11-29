import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, of, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { Movie, Screening } from '../core/models';
import { formatPrice, Item } from '../core/seats';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class SummaryComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly booking = inject(BookingService);
  private readonly screeningId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly data = signal<{ screening: Screening; movie: Movie } | null>(null);
  protected readonly items = this.booking.items;
  protected readonly total = this.booking.total;
  protected readonly formatPrice = formatPrice;

  constructor() {
    this.api
      .screening(this.screeningId)
      .pipe(
        switchMap((screening) =>
          forkJoin({ screening: of(screening), movie: this.api.movie(screening.movieId) }),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe({
        next: (data) => this.data.set(data),
        error: () => this.router.navigateByUrl('/'),
      });
  }

  protected seatText(item: Item): string {
    return item.couch ? `Couch ${item.colStart}-${item.colEnd}` : String(item.colStart);
  }

  protected remove(item: Item): void {
    const seats = this.booking.booking()?.seats ?? [];
    this.booking.setSeats(seats.filter((id) => !item.ids.includes(id)));
    if (this.booking.items().length === 0) {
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
