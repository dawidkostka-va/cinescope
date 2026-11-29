import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';
import { Movie, Reservation, ReservationRequest, Screening, ScreeningDetails } from './models';

export const API_BASE_URL = 'http://localhost:3000';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  getMovies(): Observable<Movie[]> {
    return this.http.get<Movie[]>(`${API_BASE_URL}/movies`);
  }

  getScreenings(): Observable<Screening[]> {
    return this.http.get<Screening[]>(`${API_BASE_URL}/screenings`);
  }

  getScreening(id: number): Observable<Screening> {
    return this.http.get<Screening>(`${API_BASE_URL}/screenings/${id}`);
  }

  getMovie(id: number): Observable<Movie> {
    return this.http.get<Movie>(`${API_BASE_URL}/movies/${id}`);
  }

  createReservation(reservation: ReservationRequest): Observable<Reservation> {
    return this.http.post<Reservation>(`${API_BASE_URL}/reservations`, reservation);
  }

  /** Loads a screening and its movie; fails when either request fails. */
  getScreeningDetails(id: number): Observable<ScreeningDetails> {
    return this.getScreening(id).pipe(
      switchMap((screening) => this.getMovie(screening.movieId).pipe(map((movie) => ({ screening, movie })))),
    );
  }
}
