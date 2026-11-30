import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, switchMap, map } from 'rxjs';
import { Movie, Reservation, ReservationRequest, Screening } from './models';

const BASE_URL = 'http://localhost:3000';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  movies(): Observable<Movie[]> {
    return this.http.get<Movie[]>(`${BASE_URL}/movies`);
  }

  screenings(): Observable<Screening[]> {
    return this.http.get<Screening[]>(`${BASE_URL}/screenings`);
  }

  screeningWithMovie(id: string | number): Observable<{ screening: Screening; movie: Movie }> {
    return this.http.get<Screening>(`${BASE_URL}/screenings/${encodeURIComponent(String(id))}`).pipe(
      switchMap((screening) =>
        this.http.get<Movie>(`${BASE_URL}/movies/${screening.movieId}`).pipe(map((movie) => ({ screening, movie }))),
      ),
    );
  }

  moviesAndScreenings(): Observable<{ movies: Movie[]; screenings: Screening[] }> {
    return forkJoin({ movies: this.movies(), screenings: this.screenings() });
  }

  createReservation(request: ReservationRequest): Observable<Reservation> {
    return this.http.post<Reservation>(`${BASE_URL}/reservations`, request);
  }
}
