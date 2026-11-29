import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, map, switchMap, tap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { Movie, Screening } from '../core/models';
import { BookingItem, formatPrice, seatDescription } from '../core/seats';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly booking = inject(BookingService);

  protected readonly data = signal<{ screening: Screening; movie: Movie } | null>(null);
  protected readonly formatPrice = formatPrice;
  protected readonly seatDescription = seatDescription;

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id') ?? ''),
        tap(() => this.data.set(null)),
        switchMap((id) =>
          this.api.getScreening(id).pipe(
            switchMap((screening) =>
              this.api.getMovie(screening.movieId).pipe(map((movie) => ({ screening, movie }))),
            ),
            catchError(() => {
              this.router.navigateByUrl('/');
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((data) => this.data.set(data));
  }

  protected remove(item: BookingItem): void {
    this.booking.remove(item);
    if (this.booking.items().length === 0) this.goToSeats();
  }

  protected goToSeats(): void {
    this.router.navigate(['/screenings', this.route.snapshot.paramMap.get('id'), 'seats']);
  }

  protected confirm(): void {
    this.router.navigate(['/screenings', this.route.snapshot.paramMap.get('id'), 'checkout']);
  }
}
