import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap } from 'rxjs';
import { Movie, NewReservation, Reservation, Screening } from './models';

const API = 'http://localhost:3000';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  getMovies(): Observable<Movie[]> {
    return this.http.get<Movie[]>(`${API}/movies`);
  }

  getScreenings(): Observable<Screening[]> {
    return this.http.get<Screening[]>(`${API}/screenings`);
  }

  getScreening(id: string | number): Observable<Screening> {
    return this.http.get<Screening>(`${API}/screenings/${encodeURIComponent(id)}`);
  }

  getMovie(id: number): Observable<Movie> {
    return this.http.get<Movie>(`${API}/movies/${id}`);
  }

  loadScreeningWithMovie(id: string | number): Observable<{ screening: Screening; movie: Movie }> {
    return this.getScreening(id).pipe(
      switchMap((screening) => this.getMovie(screening.movieId).pipe(map((movie) => ({ screening, movie })))),
    );
  }

  createReservation(reservation: NewReservation): Observable<Reservation> {
    return this.http.post<Reservation>(`${API}/reservations`, reservation);
  }
}
