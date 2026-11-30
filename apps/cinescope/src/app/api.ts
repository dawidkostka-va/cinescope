import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap } from 'rxjs';
import { Movie, NewReservation, Reservation, Screening } from './models';

const API_BASE_URL = 'http://localhost:3000';

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  getMovies(): Observable<Movie[]> {
    return this.http.get<Movie[]>(`${API_BASE_URL}/movies`);
  }

  getMovie(id: number): Observable<Movie> {
    return this.http.get<Movie>(`${API_BASE_URL}/movies/${id}`);
  }

  getScreenings(): Observable<Screening[]> {
    return this.http.get<Screening[]>(`${API_BASE_URL}/screenings`);
  }

  getScreening(id: string): Observable<Screening> {
    return this.http.get<Screening>(`${API_BASE_URL}/screenings/${encodeURIComponent(id)}`);
  }

  /** Creates a reservation; the backend answers with it including its id. */
  createReservation(reservation: NewReservation): Observable<Reservation> {
    return this.http.post<Reservation>(`${API_BASE_URL}/reservations`, reservation);
  }

  /** A screening together with its movie. Fails if either request fails. */
  getScreeningWithMovie(id: string): Observable<{ screening: Screening; movie: Movie }> {
    return this.getScreening(id).pipe(
      switchMap((screening) =>
        this.getMovie(screening.movieId).pipe(map((movie) => ({ screening, movie }))),
      ),
    );
  }
}
