import { Injectable, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { COUCH_PRICE, COUCH_ROW, parseSeatId, seatId, seatPrice } from './seats';

const BOOKING_STORAGE_KEY = 'cinescope.booking';

/** The values typed into the checkout form. */
export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

/** The booking in progress, kept in sessionStorage. */
export interface Booking {
  screeningId: number;
  /** Selected seat identifiers; a couch contributes both of its identifiers. */
  seats: string[];
  /** Checkout values as last typed. */
  customer?: CheckoutValues;
  /** Set once the booking is paid. */
  email?: string;
}

/** One selected seat or couch, as listed on the summary. */
export interface BookingItem {
  row: number;
  /** Identifiers the item occupies: one for a seat, two for a couch. */
  ids: string[];
  /** `12` for a seat, `Couch 3-4` for a couch. */
  description: string;
  /** Price in PLN. */
  price: number;
}

/** Turns the selected identifiers into items, ordered by row and then by column. */
export function bookingItems(seats: readonly string[]): BookingItem[] {
  const selected = new Set(seats);
  const positions = seats
    .flatMap((id) => {
      const position = parseSeatId(id);
      return position ? [position] : [];
    })
    .sort((a, b) => a.row - b.row || a.column - b.column);

  const items: BookingItem[] = [];
  const covered = new Set<string>();
  for (const { row, column } of positions) {
    const id = seatId(row, column);
    if (covered.has(id)) {
      continue;
    }
    covered.add(id);
    if (row !== COUCH_ROW) {
      items.push({ row, ids: [id], description: String(column), price: seatPrice(row) });
    } else if (column % 2 === 1) {
      // Couches cover columns 1–2, 3–4, … 23–24 of row 15 and are always selected whole.
      const partner = seatId(row, column + 1);
      if (selected.has(partner)) {
        covered.add(partner);
        items.push({
          row,
          ids: [id, partner],
          description: `Couch ${column}-${column + 1}`,
          price: COUCH_PRICE,
        });
      }
    }
  }
  return items;
}

@Injectable({ providedIn: 'root' })
export class BookingService {
  /** The stored booking, or null when there is none. */
  read(): Booking | null {
    const raw = sessionStorage.getItem(BOOKING_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Booking) : null;
  }

  /**
   * The unpaid booking of the screening, or a new empty one for it. A booking for another
   * screening, or a paid one, is replaced by the new booking.
   */
  resumeOrStart(screeningId: number): Booking {
    const current = this.read();
    if (current && current.screeningId === screeningId && !current.email) {
      return current;
    }
    const booking: Booking = { screeningId, seats: [] };
    this.write(booking);
    return booking;
  }

  /** Replaces the selected seats of the booking of the screening. */
  setSeats(screeningId: number, seats: readonly string[]): void {
    this.merge(screeningId, { seats: [...seats] });
  }

  /** Keeps the checkout values in the booking of the screening. */
  setCustomer(screeningId: number, customer: CheckoutValues): void {
    this.merge(screeningId, { customer });
  }

  /** Marks the booking of the screening as paid, with the customer's email address. */
  markPaid(screeningId: number, email: string): void {
    this.merge(screeningId, { email });
  }

  clear(): void {
    sessionStorage.removeItem(BOOKING_STORAGE_KEY);
  }

  /** Changes fields of the booking of the screening, keeping the other fields. */
  private merge(screeningId: number, changes: Partial<Booking>): void {
    const current = this.read();
    const kept = current?.screeningId === screeningId ? current : null;
    this.write({ screeningId, seats: [], ...kept, ...changes });
  }

  private write(booking: Booking): void {
    sessionStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(booking));
  }
}

/** Lets the confirmation be entered only with a paid booking. */
export const bookingPaidGuard: CanActivateFn = () => {
  const booking = inject(BookingService).read();
  return booking?.email ? true : inject(Router).createUrlTree(['/']);
};

/** Lets a screen of the screening in the `:id` route be entered only with an unpaid booking that has seats. */
export const bookingInProgressGuard: CanActivateFn = (route) => {
  const booking = inject(BookingService).read();
  const screeningId = Number(route.paramMap.get('id'));
  if (booking && !booking.email && booking.screeningId === screeningId && booking.seats.length > 0) {
    return true;
  }
  return inject(Router).createUrlTree(['/']);
};
