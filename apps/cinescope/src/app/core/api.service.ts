import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';
import { Movie, Reservation, Screening } from './models';

/** Backend base URL (spec section 2). */
export const API_BASE_URL = 'http://localhost:3000';

/** A screening with its movie, as the seat map and summary screens show them. */
export interface LoadedScreening {
  screening: Screening;
  movie: Movie;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  getMovies(): Observable<Movie[]> {
    return this.http.get<Movie[]>(`${API_BASE_URL}/movies`);
  }

  /** Screenings of one day, `date` as ISO YYYY-MM-DD. */
  getScreeningsOn(date: string): Observable<Screening[]> {
    return this.http.get<Screening[]>(`${API_BASE_URL}/screenings`, { params: { date } });
  }

  getScreening(id: number): Observable<Screening> {
    return this.http.get<Screening>(`${API_BASE_URL}/screenings/${id}`);
  }

  getMovie(id: number): Observable<Movie> {
    return this.http.get<Movie>(`${API_BASE_URL}/movies/${id}`);
  }

  /** Creates a reservation; the backend answers `201` with the object plus its `id`. */
  createReservation(reservation: Omit<Reservation, 'id'>): Observable<Reservation> {
    return this.http.post<Reservation>(`${API_BASE_URL}/reservations`, reservation);
  }

  /** A screening together with its movie; fails when either request fails. */
  getScreeningWithMovie(id: number): Observable<LoadedScreening> {
    return this.getScreening(id).pipe(
      switchMap((screening) =>
        this.getMovie(screening.movieId).pipe(map((movie) => ({ screening, movie }))),
      ),
    );
  }
}
