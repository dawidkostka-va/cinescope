import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, map, switchMap } from 'rxjs';
import { BookingStore } from '../booking/booking';
import { formatPrice, Ticket, ticketsOf } from '../booking/tickets';
import { CinemaApi } from '../cinema-api';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(CinemaApi);
  private readonly store = inject(BookingStore);

  protected readonly formatPrice = formatPrice;

  /** Identifiers of the seats in the booking; a couch contributes both of its identifiers. */
  private readonly selected = signal<ReadonlySet<string>>(new Set(this.store.get()?.seats ?? []));

  private readonly loaded = toSignal(
    this.route.paramMap.pipe(
      map((params) => Number(params.get('id'))),
      switchMap((id) =>
        this.api.getScreeningWithMovie(id).pipe(
          catchError(() => {
            void this.router.navigate(['/']);
            return EMPTY;
          }),
        ),
      ),
    ),
    { initialValue: null },
  );

  protected readonly view = computed(() => {
    const loaded = this.loaded();
    if (loaded === null) {
      return null;
    }
    const tickets = ticketsOf(this.selected());
    return {
      title: loaded.movie.title,
      date: loaded.screening.date,
      time: loaded.screening.time,
      tickets,
      total: tickets.reduce((sum, ticket) => sum + ticket.price, 0),
    };
  });

  /** Takes a ticket out of the booking; removing the last one returns to the seat map. */
  protected onRemove(ticket: Ticket): void {
    const loaded = this.loaded();
    if (loaded === null) {
      return;
    }
    const next = new Set([...this.selected()].filter((id) => !ticket.seatIds.includes(id)));
    this.selected.set(next);
    this.store.update({ seats: [...next] });
    if (next.size === 0) {
      void this.router.navigate(['/screenings', loaded.screening.id, 'seats']);
    }
  }

  protected onBack(): void {
    const loaded = this.loaded();
    if (loaded !== null) {
      void this.router.navigate(['/screenings', loaded.screening.id, 'seats']);
    }
  }

  protected onConfirm(): void {
    const loaded = this.loaded();
    if (loaded !== null) {
      void this.router.navigate(['/screenings', loaded.screening.id, 'checkout']);
    }
  }
}
