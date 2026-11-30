import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { BookingItem, Movie, Screening } from '../core/models';
import { formatPrice, itemPrice } from '../core/util';

@Component({
  selector: 'app-summary',
  imports: [MatButton],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly bookingService = inject(BookingService);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly screening = signal<Screening | null>(null);
  protected readonly movie = signal<Movie | null>(null);

  protected readonly rows = computed(() =>
    this.bookingService.items().map((item) => ({
      item,
      seat: item.start === item.end ? `${item.start}` : `Couch ${item.start}-${item.end}`,
      price: formatPrice(itemPrice(item)),
    })),
  );
  protected readonly total = computed(() => `Total: ${formatPrice(this.bookingService.total())}`);

  constructor() {
    this.api
      .screening(this.id)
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

  protected remove(item: BookingItem): void {
    const remaining = this.bookingService
      .items()
      .filter((i) => !(i.row === item.row && i.start === item.start));
    this.bookingService.setItems(remaining);
    if (remaining.length === 0) this.router.navigate(['/screenings', this.id, 'seats']);
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.id, 'seats']);
  }

  protected confirm(): void {
    this.router.navigate(['/screenings', this.id, 'checkout']);
  }
}
