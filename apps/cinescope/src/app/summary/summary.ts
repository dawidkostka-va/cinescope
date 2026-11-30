import { Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { Api } from '../api';
import { Booking, loadBooking, saveBooking } from '../booking';
import { formatPrice, Ticket, ticketsOf } from '../tickets';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id') ?? '')),
    { requireSync: true },
  );

  /** The booking in progress; the route guard guarantees it exists for this screening. */
  private readonly booking = signal<Booking | null>(loadBooking());

  readonly formatPrice = formatPrice;
  readonly tickets = computed(() => ticketsOf(this.booking()?.seats ?? []));
  readonly total = computed(() => this.tickets().reduce((sum, ticket) => sum + ticket.price, 0));

  /** The screening and its movie; a failure to load either redirects to `/`. */
  readonly data = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) => this.api.getScreeningWithMovie(id),
  });

  /** Removes a ticket's seats from the booking. Removing the last ticket returns to the seat map. */
  remove(ticket: Ticket): void {
    const booking = this.booking();
    if (!booking) {
      return;
    }
    const updated: Booking = {
      ...booking,
      seats: booking.seats.filter((seat) => !ticket.ids.includes(seat)),
    };
    saveBooking(updated);
    this.booking.set(updated);
    if (updated.seats.length === 0) {
      void this.router.navigateByUrl(`/screenings/${this.id()}/seats`);
    }
  }

  /** `Back` returns to the seat map with the selection intact. */
  back(): void {
    void this.router.navigateByUrl(`/screenings/${this.id()}/seats`);
  }

  /** `Confirm` moves on to the checkout. */
  confirm(): void {
    void this.router.navigateByUrl(`/screenings/${this.id()}/checkout`);
  }

  constructor() {
    effect(() => {
      if (this.data.error()) {
        void this.router.navigateByUrl('/');
      }
    });
  }
}
