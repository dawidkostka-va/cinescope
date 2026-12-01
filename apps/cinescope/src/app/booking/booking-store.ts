import { Injectable, signal } from '@angular/core';

/** `sessionStorage` key of the booking. */
const STORAGE_KEY = 'cinescope.booking';

/** Values typed into the checkout form, kept as they are typed (section 7.1). */
export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  termsAccepted: boolean;
}

export function emptyCheckout(): CheckoutValues {
  return { firstName: '', lastName: '', email: '', confirmEmail: '', phone: '', termsAccepted: false };
}

export interface Booking {
  screeningId: number;
  /** Seat identifiers of the booking; a couch contributes both of its seats. */
  seats: string[];
  /** Values typed into the checkout form. */
  checkout: CheckoutValues;
  /** Email address of the customer once the booking is paid; null while it is in progress. */
  paidEmail: string | null;
}

function isBooking(value: unknown): value is Booking {
  const candidate = value as Partial<Booking> | null;
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    typeof candidate.screeningId === 'number' &&
    Array.isArray(candidate.seats) &&
    candidate.seats.every((seat) => typeof seat === 'string') &&
    (candidate.paidEmail === null || typeof candidate.paidEmail === 'string')
  );
}

function isCheckoutValues(value: unknown): value is CheckoutValues {
  const candidate = value as Partial<CheckoutValues> | null;
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    typeof candidate.firstName === 'string' &&
    typeof candidate.lastName === 'string' &&
    typeof candidate.email === 'string' &&
    typeof candidate.confirmEmail === 'string' &&
    typeof candidate.phone === 'string' &&
    typeof candidate.termsAccepted === 'boolean'
  );
}

function readStored(): Booking | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!isBooking(value)) {
      return null;
    }
    // A booking stored before the checkout form was kept starts with an empty form.
    const checkout: unknown = (value as Partial<Booking>).checkout;
    return { ...value, checkout: isCheckoutValues(checkout) ? checkout : emptyCheckout() };
  } catch {
    return null;
  }
}

function writeStored(booking: Booking | null): void {
  try {
    if (booking === null) {
      sessionStorage.removeItem(STORAGE_KEY);
    } else {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
    }
  } catch {
    // Storage is unavailable: the booking then lasts only as long as the application runs.
  }
}

/** The booking in progress, kept in `sessionStorage` so that it survives a reload. */
@Injectable({ providedIn: 'root' })
export class BookingStore {
  private readonly state = signal<Booking | null>(readStored());

  readonly booking = this.state.asReadonly();

  /**
   * Makes the booking in progress belong to a screening. An unpaid booking for that screening is
   * kept; anything else (no booking, another screening, a paid booking) is replaced by an empty one.
   */
  open(screeningId: number): void {
    const current = this.state();
    if (current?.screeningId === screeningId && current.paidEmail === null) {
      return;
    }
    this.save({ screeningId, seats: [], checkout: emptyCheckout(), paidEmail: null });
  }

  /** Replaces the seats of the booking in progress. */
  setSeats(seats: string[]): void {
    const current = this.state();
    if (current) {
      this.save({ ...current, seats });
    }
  }

  /** Replaces the checkout form values of the booking. */
  setCheckout(checkout: CheckoutValues): void {
    const current = this.state();
    if (current) {
      this.save({ ...current, checkout });
    }
  }

  /** Marks the booking as paid by the customer with this email address. */
  markPaid(email: string): void {
    const current = this.state();
    if (current) {
      this.save({ ...current, paidEmail: email });
    }
  }

  clear(): void {
    this.save(null);
  }

  private save(booking: Booking | null): void {
    this.state.set(booking);
    writeStored(booking);
  }
}
