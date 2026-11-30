import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { EMPTY, catchError, Observable, switchMap, tap } from 'rxjs';
import { bookingFor, parseScreeningId, updateBooking } from '../booking';
import { CinemaApi } from '../cinema-api';
import { Movie, Screening } from '../models';
import { formatPrice, Ticket, ticketsFor } from './tickets';

interface LoadedScreening {
  screening: Screening;
  movie: Movie;
}

interface SummaryView {
  id: number;
  movieTitle: string;
  dateTime: string;
  tickets: Ticket[];
  total: string;
}

/** Ticket summary (section 6): lists the booking's tickets with prices and the total. */
@Component({
  selector: 'app-booking-summary',
  imports: [MatButtonModule],
  templateUrl: './booking-summary.html',
  styleUrl: './booking-summary.scss',
})
export class BookingSummary {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);

  /** Bound from the `id` route parameter (see withComponentInputBinding). */
  readonly id = input<string | null>(null);

  readonly formatPrice = formatPrice;

  /** Null while the screening is loading; the redirect to `/` happens when it cannot be loaded. */
  private readonly loaded = toSignal(toObservable(this.id).pipe(switchMap((raw) => this.load(raw))), {
    initialValue: null,
  });

  /** Seat identifiers of the booking; removing a ticket updates them and so the total. */
  private readonly seats = signal<readonly string[]>([]);

  readonly view = computed<SummaryView | null>(() => {
    const loaded = this.loaded();
    if (!loaded) {
      return null;
    }
    const tickets = ticketsFor(this.seats());
    return {
      id: loaded.screening.id,
      movieTitle: loaded.movie.title,
      dateTime: `${loaded.screening.date} ${loaded.screening.time}`,
      tickets,
      total: formatPrice(tickets.reduce((sum, ticket) => sum + ticket.price, 0)),
    };
  });

  remove(ticket: Ticket): void {
    const view = this.view();
    if (!view) {
      return;
    }
    const seats = this.seats().filter((id) => !ticket.seatIds.includes(id));
    updateBooking({ seats: [...seats] });
    if (seats.length === 0) {
      void this.router.navigate(['/screenings', view.id, 'seats']);
      return;
    }
    this.seats.set(seats);
  }

  back(id: number): void {
    void this.router.navigate(['/screenings', id, 'seats']);
  }

  confirm(id: number): void {
    void this.router.navigate(['/screenings', id, 'checkout']);
  }

  private load(raw: string | null): Observable<LoadedScreening> {
    const id = parseScreeningId(raw);
    const booking = bookingFor(id);
    if (id === null || booking === null) {
      return this.redirectHome();
    }

    return this.api.getScreeningWithMovie(id).pipe(
      tap(() => this.seats.set(booking.seats)),
      catchError(() => this.redirectHome()),
    );
  }

  private redirectHome(): Observable<never> {
    void this.router.navigate(['/']);
    return EMPTY;
  }
}
