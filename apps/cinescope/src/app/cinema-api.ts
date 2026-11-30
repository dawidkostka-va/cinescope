import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Movie, NewReservation, Reservation, Screening } from './models';

const API_BASE_URL = 'http://localhost:3000';

@Injectable({ providedIn: 'root' })
export class CinemaApi {
  private readonly http = inject(HttpClient);

  getMovies() {
    return this.http.get<Movie[]>(`${API_BASE_URL}/movies`);
  }

  getMovie(id: number) {
    return this.http.get<Movie>(`${API_BASE_URL}/movies/${id}`);
  }

  getScreenings() {
    return this.http.get<Screening[]>(`${API_BASE_URL}/screenings`);
  }

  getScreening(id: number) {
    return this.http.get<Screening>(`${API_BASE_URL}/screenings/${id}`);
  }

  createReservation(reservation: NewReservation) {
    return this.http.post<Reservation>(`${API_BASE_URL}/reservations`, reservation);
  }
}
