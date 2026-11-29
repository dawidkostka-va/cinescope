import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { Booking, loadBooking, saveBooking } from '../booking';
import { CinemaApi } from '../cinema-api';
import { formatPrice, Ticket, ticketsOf } from '../tickets';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);

  /** The `:id` route parameter, bound by the router. */
  readonly id = input.required<string>();

  /** The screening and its movie, loaded once per screening id. */
  protected readonly data = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) =>
      this.api.screening(id).pipe(
        switchMap((screening) =>
          this.api.movie(screening.movieId).pipe(map((movie) => ({ screening, movie }))),
        ),
      ),
  });

  /** The booking in progress; the route guard guarantees it belongs to this screening. */
  private readonly booking = signal<Booking | null>(loadBooking());

  protected readonly tickets = computed<Ticket[]>(() => ticketsOf(this.booking()?.seats ?? []));

  protected readonly total = computed(() =>
    this.tickets().reduce((sum, ticket) => sum + ticket.price, 0),
  );

  protected readonly formatPrice = formatPrice;

  constructor() {
    // An unknown or unloadable screening sends the customer back to the movie list.
    effect(() => {
      if (this.data.status() === 'error') {
        void this.router.navigate(['/']);
      }
    });
  }

  protected remove(ticket: Ticket): void {
    const current = this.booking();
    if (!current) {
      return;
    }
    const booking: Booking = {
      ...current,
      seats: current.seats.filter((id) => !ticket.ids.includes(id)),
    };
    saveBooking(booking);
    this.booking.set(booking);
    if (booking.seats.length === 0) {
      void this.router.navigate(['/screenings', this.id(), 'seats']);
    }
  }

  protected back(): void {
    void this.router.navigate(['/screenings', this.id(), 'seats']);
  }

  protected confirm(): void {
    void this.router.navigate(['/screenings', this.id(), 'checkout']);
  }
}
