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

/** A screening together with its movie. */
export interface ScreeningDetails {
  screening: Screening;
  movie: Movie;
}

export interface Customer {
  firstName: string;
  lastName: string;
  email: string;
  /** Empty when not provided. */
  phone: string;
}

export interface Reservation {
  id: number;
  screeningId: number;
  seats: string[];
  customer: Customer;
  /** In PLN. */
  totalPrice: number;
}

/** A reservation as sent to the backend, before it has an id. */
export type NewReservation = Omit<Reservation, 'id'>;
