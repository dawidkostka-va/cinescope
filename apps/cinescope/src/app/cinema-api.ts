import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap, throwError } from 'rxjs';
import { Movie, NewReservation, Reservation, Screening, ScreeningDetails } from './cinema.model';

const API_BASE_URL = 'http://localhost:3000';

@Injectable({ providedIn: 'root' })
export class CinemaApi {
  private readonly http = inject(HttpClient);

  movies(): Observable<Movie[]> {
    return this.http.get<Movie[]>(`${API_BASE_URL}/movies`);
  }

  movie(id: number): Observable<Movie> {
    return this.http.get<Movie>(`${API_BASE_URL}/movies/${id}`);
  }

  screeningsOnDate(date: string): Observable<Screening[]> {
    return this.http.get<Screening[]>(`${API_BASE_URL}/screenings`, { params: { date } });
  }

  screening(id: string): Observable<Screening> {
    return this.http.get<Screening>(`${API_BASE_URL}/screenings/${id}`);
  }

  /** Creates a reservation. Any failure (network or non-2xx status) is reported as an error. */
  createReservation(reservation: NewReservation): Observable<Reservation> {
    return this.http.post<Reservation>(`${API_BASE_URL}/reservations`, reservation);
  }

  /** A screening and its movie. A malformed id fails without a request. */
  screeningDetails(id: string): Observable<ScreeningDetails> {
    if (!/^\d+$/.test(id)) {
      return throwError(() => new Error(`Unknown screening id: ${id}`));
    }
    return this.screening(id).pipe(
      switchMap((screening) => this.movie(screening.movieId).pipe(map((movie) => ({ screening, movie })))),
    );
  }
}
