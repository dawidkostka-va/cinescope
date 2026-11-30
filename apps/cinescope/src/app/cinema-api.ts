import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export const API_BASE_URL = 'http://localhost:3000';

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

export interface MovieListing {
  movie: Movie;
  screenings: Screening[];
}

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
    /** `""` when no phone number was given. */
    phone: string;
  };
  totalPrice: number;
}

export interface Reservation extends ReservationRequest {
  id: number;
}

@Injectable({ providedIn: 'root' })
export class CinemaApi {
  private readonly http = inject(HttpClient);

  /** A screening with its movie; rejects when either request fails. */
  async loadScreening(id: string): Promise<ScreeningDetails> {
    const screening = await firstValueFrom(
      this.http.get<Screening>(`${API_BASE_URL}/screenings/${encodeURIComponent(id)}`),
    );
    const movie = await firstValueFrom(this.http.get<Movie>(`${API_BASE_URL}/movies/${screening.movieId}`));
    return { screening, movie };
  }

  /** Creates the reservation; rejects when the request fails or the status is not 2xx. */
  createReservation(request: ReservationRequest): Promise<Reservation> {
    return firstValueFrom(this.http.post<Reservation>(`${API_BASE_URL}/reservations`, request));
  }

  /** Movies with at least one screening on `date`, in backend order, with that day's screenings by time. */
  async loadMovieListing(date: string): Promise<MovieListing[]> {
    const [movies, screenings] = await Promise.all([
      firstValueFrom(this.http.get<Movie[]>(`${API_BASE_URL}/movies`)),
      firstValueFrom(this.http.get<Screening[]>(`${API_BASE_URL}/screenings`, { params: { date } })),
    ]);
    const daysScreenings = screenings.filter((screening) => screening.date === date);

    return movies
      .map((movie) => ({
        movie,
        screenings: daysScreenings
          .filter((screening) => screening.movieId === movie.id)
          .sort((a, b) => a.time.localeCompare(b.time)),
      }))
      .filter((listing) => listing.screenings.length > 0);
  }
}
