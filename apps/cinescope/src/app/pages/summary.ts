import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { Movie, Screening } from '../core/models';
import { BookingItem, formatPrice, seatDescription } from '../core/seats';

@Component({
  selector: 'app-summary-page',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class SummaryPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly bookingService = inject(BookingService);

  readonly id = input.required<string>();

  protected readonly data = signal<{ screening: Screening; movie: Movie } | null>(null);
  protected readonly formatPrice = formatPrice;
  protected readonly seatDescription = seatDescription;

  ngOnInit(): void {
    this.api
      .screening(this.id())
      .pipe(
        switchMap((screening) => this.api.movie(screening.movieId).pipe(map((movie) => ({ screening, movie })))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (data) => this.data.set(data),
        error: () => this.router.navigateByUrl('/'),
      });
  }

  protected remove(item: BookingItem): void {
    this.bookingService.removeItem(item);
    if (this.bookingService.items().length === 0) {
      this.router.navigate(['/screenings', this.id(), 'seats']);
    }
  }

  protected back(): void {
    this.router.navigate(['/screenings', this.id(), 'seats']);
  }

  protected confirm(): void {
    this.router.navigate(['/screenings', this.id(), 'checkout']);
  }
}
