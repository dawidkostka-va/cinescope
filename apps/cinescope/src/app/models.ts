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

export interface Reservation {
  id: number;
  screeningId: number;
  /** Seat identifiers; a couch contributes both of its identifiers. */
  seats: string[];
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    /** `""` when not provided. */
    phone: string;
  };
  /** In PLN. */
  totalPrice: number;
}
