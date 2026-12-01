import { Component, computed, effect, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { BookingStore } from '../booking/booking-store';
import { Ticket, bookingTotal, describeTicket, formatPrice, ticketsOf } from '../booking/tickets';
import { CinemaApi } from '../cinema-api';

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(CinemaApi);
  private readonly bookingStore = inject(BookingStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });

  protected readonly data = resource({
    params: () => this.params().get('id'),
    loader: ({ params }) => firstValueFrom(this.api.screeningDetails(params ?? '')),
  });

  protected readonly tickets = computed(() =>
    ticketsOf(this.bookingStore.booking()?.seats ?? []).map((ticket) => ({
      ticket,
      seat: describeTicket(ticket),
      price: formatPrice(ticket.price),
    })),
  );

  protected readonly total = computed(() => formatPrice(bookingTotal(this.bookingStore.booking()?.seats ?? [])));

  constructor() {
    // A screening or movie that cannot be loaded sends the customer back to the movie list.
    effect(() => {
      if (this.data.error()) {
        void this.router.navigateByUrl('/');
      }
    });
  }

  /** Takes a seat or couch out of the booking; removing the last one returns to the seat map. */
  protected remove(ticket: Ticket, screeningId: number): void {
    const remaining = (this.bookingStore.booking()?.seats ?? []).filter((id) => !ticket.seatIds.includes(id));
    this.bookingStore.setSeats(remaining);
    if (remaining.length === 0) {
      this.toSeatMap(screeningId);
    }
  }

  protected toSeatMap(screeningId: number): void {
    void this.router.navigate(['/screenings', screeningId, 'seats']);
  }

  protected toCheckout(screeningId: number): void {
    void this.router.navigate(['/screenings', screeningId, 'checkout']);
  }
}
