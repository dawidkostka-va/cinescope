import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { BookingService } from '../../core/booking.service';
import { BookedItem, Movie, Screening } from '../../core/models';
import { formatPrice, itemPrice, totalPrice } from '../../core/seating';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(ApiService);
  private readonly bookingService = inject(BookingService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly screeningId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly screening = signal<Screening | null>(null);
  protected readonly movie = signal<Movie | null>(null);

  protected readonly rows = computed(() =>
    (this.bookingService.booking()?.items ?? []).map((item) => ({
      item,
      seat: item.to > item.from ? `Couch ${item.from}-${item.to}` : `${item.from}`,
      price: formatPrice(itemPrice(item)),
    })),
  );
  protected readonly total = computed(() => formatPrice(totalPrice(this.bookingService.booking()?.items ?? [])));

  constructor() {
    this.api
      .screening(this.screeningId)
      .pipe(
        switchMap((screening) => this.api.movie(screening.movieId).pipe(map((movie) => ({ screening, movie })))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ screening, movie }) => {
          this.screening.set(screening);
          this.movie.set(movie);
        },
        error: () => this.router.navigateByUrl('/'),
      });
  }

  protected remove(target: BookedItem): void {
    const items = (this.bookingService.booking()?.items ?? []).filter(
      (item) => !(item.row === target.row && item.from === target.from),
    );
    this.bookingService.setItems(items);
    if (items.length === 0) {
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
