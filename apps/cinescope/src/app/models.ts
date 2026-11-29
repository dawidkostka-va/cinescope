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

/** Body of `POST /reservations`. */
export interface ReservationRequest {
  screeningId: number;
  seats: string[];
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
  totalPrice: number;
}

/** A reservation as stored by the backend. */
export interface Reservation extends ReservationRequest {
  id: number;
}
