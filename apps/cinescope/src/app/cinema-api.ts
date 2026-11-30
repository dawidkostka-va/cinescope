import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable, switchMap } from 'rxjs';
import { Movie, NewReservation, Reservation, Screening } from './models';

export const API_URL = 'http://localhost:3000';

@Injectable({ providedIn: 'root' })
export class CinemaApi {
  private readonly http = inject(HttpClient);

  /** Loads all movies and the screenings of one day (ISO date). */
  getMoviesForDay(date: string): Observable<{ movies: Movie[]; screenings: Screening[] }> {
    return forkJoin({
      movies: this.http.get<Movie[]>(`${API_URL}/movies`),
      screenings: this.http.get<Screening[]>(`${API_URL}/screenings`, { params: { date } }),
    });
  }

  /** Loads one screening and the movie it belongs to. Fails on 404 or any other error. */
  getScreeningWithMovie(id: number): Observable<{ screening: Screening; movie: Movie }> {
    return this.http.get<Screening>(`${API_URL}/screenings/${id}`).pipe(
      switchMap((screening) =>
        this.http.get<Movie>(`${API_URL}/movies/${screening.movieId}`).pipe(map((movie) => ({ screening, movie }))),
      ),
    );
  }

  /** Sends a reservation (section 2.2). Fails on any non-2xx status or network error. */
  createReservation(reservation: NewReservation): Observable<Reservation> {
    return this.http.post<Reservation>(`${API_URL}/reservations`, reservation);
  }
}
