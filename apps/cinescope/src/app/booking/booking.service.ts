import { Injectable } from '@angular/core';

const STORAGE_KEY = 'cinescope.booking';

/** Values typed into the checkout form (section 7.1). */
export interface CheckoutForm {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

/** The booking in progress (section 3.1), kept in `sessionStorage`. */
export interface Booking {
  screeningId: number;
  /** Seat identifiers `R<row>C<column>`; a couch contributes both of its identifiers. */
  seats: string[];
  /** The checkout values, kept as they are typed. Absent until the customer types something. */
  form?: CheckoutForm;
  /** The customer's email address, set once the booking is paid. */
  paidEmail?: string;
}

/** Reads, writes and clears the booking in `sessionStorage`. */
@Injectable({ providedIn: 'root' })
export class BookingService {
  /** The stored booking, or `null` when there is none or it cannot be read. */
  current(): Booking | null {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored === null) {
      return null;
    }
    try {
      const booking = JSON.parse(stored) as Booking;
      return typeof booking.screeningId === 'number' && Array.isArray(booking.seats) ? booking : null;
    } catch {
      return null;
    }
  }

  save(booking: Booking): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
  }

  clear(): void {
    sessionStorage.removeItem(STORAGE_KEY);
  }
}
