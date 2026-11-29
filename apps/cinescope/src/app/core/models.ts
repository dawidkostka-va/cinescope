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

export interface CustomerForm {
  firstName: string;
  lastName: string;
  email: string;
  confirmEmail: string;
  phone: string;
  terms: boolean;
}

export interface Booking {
  screeningId: number;
  seats: string[];
  form: CustomerForm;
  paid: boolean;
  email: string;
}

export interface ReservationRequest {
  screeningId: number;
  seats: string[];
  customer: { firstName: string; lastName: string; email: string; phone: string };
  totalPrice: number;
}
