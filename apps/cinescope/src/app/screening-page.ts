import { Observable, map, switchMap } from 'rxjs';
import { CinemaApi } from './cinema-api';
import { Movie, Screening } from './models';
import { AuditoriumRow, buildAuditorium } from './seat-selection/auditorium';

/** A screening with its movie and the auditorium laid out for its occupied seats. */
export interface ScreeningPage {
  screening: Screening;
  movie: Movie;
  rows: AuditoriumRow[];
}

/** Loads a screening and its movie; errors are passed on to the caller. */
export function loadScreeningPage(api: CinemaApi, id: number): Observable<ScreeningPage> {
  return api.getScreening(id).pipe(
    switchMap((screening) =>
      api.getMovie(screening.movieId).pipe(
        map((movie) => ({
          screening,
          movie,
          rows: buildAuditorium(screening.occupiedSeats),
        })),
      ),
    ),
  );
}
