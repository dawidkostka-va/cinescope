export interface Movie {
  id: number;
  title: string;
  genre: string;
  runtimeMinutes: number;
  format: 'PL dubbing' | 'PL subtitles';
}

export interface Screening {
  id: number;
  movieId: number;
  date: string;
  time: string;
  occupiedSeats: string[];
}

export interface Customer {
  firstName: string;
  lastName: string;
  email: string;
  /** Empty when no phone number was given. */
  phone: string;
}

export interface Reservation {
  id: number;
  screeningId: number;
  /** Seat identifiers; a couch contributes both of its identifiers. */
  seats: string[];
  customer: Customer;
  /** In PLN. */
  totalPrice: number;
}

/** A reservation before the backend has assigned its id (the `POST /reservations` body). */
export type NewReservation = Omit<Reservation, 'id'>;
