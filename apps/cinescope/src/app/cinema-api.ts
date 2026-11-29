import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, Observable, switchMap } from 'rxjs';
import { Movie, NewReservation, Reservation, Screening } from './cinema.models';

const API_BASE_URL = 'http://localhost:3000';

/** A screening together with the movie it shows. */
export interface ScreeningWithMovie {
  screening: Screening;
  movie: Movie;
}

@Injectable({ providedIn: 'root' })
export class CinemaApi {
  private readonly http = inject(HttpClient);

  getMovies(): Observable<Movie[]> {
    return this.http.get<Movie[]>(`${API_BASE_URL}/movies`);
  }

  getScreeningsOnDate(isoDate: string): Observable<Screening[]> {
    return this.http.get<Screening[]>(`${API_BASE_URL}/screenings`, { params: { date: isoDate } });
  }

  getScreening(id: number): Observable<Screening> {
    return this.http.get<Screening>(`${API_BASE_URL}/screenings/${id}`);
  }

  getMovie(id: number): Observable<Movie> {
    return this.http.get<Movie>(`${API_BASE_URL}/movies/${id}`);
  }

  createReservation(reservation: NewReservation): Observable<Reservation> {
    return this.http.post<Reservation>(`${API_BASE_URL}/reservations`, reservation);
  }

  getScreeningWithMovie(id: number): Observable<ScreeningWithMovie> {
    return this.getScreening(id).pipe(
      switchMap((screening) =>
        this.getMovie(screening.movieId).pipe(map((movie): ScreeningWithMovie => ({ screening, movie }))),
      ),
    );
  }
}
