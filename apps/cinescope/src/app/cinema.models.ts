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
  /** `""` when not provided. */
  phone: string;
}

/** A reservation as sent to the backend; the backend adds the `id`. */
export interface Reservation {
  id: number;
  screeningId: number;
  seats: string[];
  customer: Customer;
  /** In PLN. */
  totalPrice: number;
}

export type NewReservation = Omit<Reservation, 'id'>;
