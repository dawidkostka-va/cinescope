import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, of, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { Movie, Screening } from '../core/models';
import { Ticket, formatPrice, ticketDescription } from '../core/seats';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly booking = inject(BookingService);

  protected readonly screening = signal<Screening | null>(null);
  protected readonly movie = signal<Movie | null>(null);
  protected readonly show = this.screening.asReadonly();
  protected readonly tickets = this.booking.tickets;
  protected readonly total = computed(() => this.booking.total().toFixed(2));
  protected readonly formatPrice = formatPrice;
  protected readonly description = ticketDescription;

  constructor() {
    this.api
      .screening(this.route.snapshot.paramMap.get('id') ?? '')
      .pipe(
        switchMap((screening) =>
          forkJoin({ screening: of(screening), movie: this.api.movie(screening.movieId) }),
        ),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: ({ screening, movie }) => {
          this.screening.set(screening);
          this.movie.set(movie);
        },
        error: () => this.router.navigateByUrl('/'),
      });
  }

  protected remove(ticket: Ticket): void {
    const remaining = this.booking.seats().filter((id) => !ticket.ids.includes(id));
    this.booking.setSeats(remaining);
    if (remaining.length === 0) {
      this.goTo('seats');
    }
  }

  protected goTo(page: 'seats' | 'checkout'): void {
    const id = this.route.snapshot.paramMap.get('id');
    this.router.navigate(['/screenings', id, page]);
  }
}
