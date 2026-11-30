import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap } from 'rxjs';
import { Movie, NewReservation, Reservation, Screening } from './cinema.models';

const API_URL = 'http://localhost:3000';

export interface ScreeningWithMovie {
  screening: Screening;
  movie: Movie;
}

/** Loads a screening and then the movie it references; any failure errors the stream. */
export function loadScreeningWithMovie(
  api: Pick<CinemaApi, 'getScreening' | 'getMovie'>,
  id: string,
): Observable<ScreeningWithMovie> {
  return api
    .getScreening(id)
    .pipe(
      switchMap((screening) =>
        api.getMovie(screening.movieId).pipe(map((movie) => ({ screening, movie }))),
      ),
    );
}

@Injectable({ providedIn: 'root' })
export class CinemaApi {
  private readonly http = inject(HttpClient);

  getMovies(): Observable<Movie[]> {
    return this.http.get<Movie[]>(`${API_URL}/movies`);
  }

  getMovie(id: number): Observable<Movie> {
    return this.http.get<Movie>(`${API_URL}/movies/${id}`);
  }

  getScreenings(date: string): Observable<Screening[]> {
    return this.http.get<Screening[]>(`${API_URL}/screenings`, { params: { date } });
  }

  getScreening(id: string): Observable<Screening> {
    return this.http.get<Screening>(`${API_URL}/screenings/${encodeURIComponent(id)}`);
  }

  createReservation(reservation: NewReservation): Observable<Reservation> {
    return this.http.post<Reservation>(`${API_URL}/reservations`, reservation);
  }
}
