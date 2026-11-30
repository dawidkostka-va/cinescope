import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../api.service';
import { BookingService } from '../booking.service';
import { Movie, Screening } from '../models';
import { Item, formatPrice } from '../seating';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly router = inject(Router);
  private readonly booking = inject(BookingService);
  private readonly screeningId: number;

  protected readonly screening = signal<Screening | null>(null);
  protected readonly movie = signal<Movie | null>(null);
  protected readonly items = this.booking.items;
  protected readonly total = computed(() => formatPrice(this.booking.total()));

  constructor() {
    const id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
    this.screeningId = Number(id);
    inject(ApiService)
      .screeningWithMovie(id)
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe({
        next: ({ screening, movie }) => {
          this.screening.set(screening);
          this.movie.set(movie);
        },
        error: () => {
          this.router.navigateByUrl('/');
        },
      });
  }

  protected price(item: Item): string {
    return formatPrice(item.price);
  }

  protected seatText(item: Item): string {
    return item.colStart === item.colEnd ? `${item.colStart}` : `Couch ${item.colStart}-${item.colEnd}`;
  }

  protected remove(item: Item): void {
    this.booking.setSeats(this.booking.seats().filter((id) => !item.ids.includes(id)));
    if (this.booking.seats().length === 0) {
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
