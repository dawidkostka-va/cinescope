import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, EMPTY, map, Observable, startWith, switchMap } from 'rxjs';
import { BookingStore } from '../booking';
import { CinemaApi } from '../cinema-api';
import { AuditoriumCell, AuditoriumRow, buildAuditorium, cellIds } from '../seat-map/auditorium';
import { cellLabel, deselectCell, Selection, selectedCells } from '../seat-map/selection';
import { Movie, Screening } from '../models';
import { formatPrice, priceOf } from '../pricing';

interface LoadedSummary {
  screening: Screening;
  movie: Movie;
  rows: AuditoriumRow[];
}

type SummaryState = { status: 'loading' } | ({ status: 'loaded' } & LoadedSummary);

const LOADING: SummaryState = { status: 'loading' };

/** One ticket of the summary: a selected seat or couch. */
export interface SummaryItem {
  key: string;
  cell: AuditoriumCell;
  title: string;
  dateTime: string;
  row: number;
  seat: string;
  amount: number;
  price: string;
}

/** Description of a seat (its column) or a couch (`Couch <a>-<b>`), as shown in the summary. */
function describeSeat(cell: AuditoriumCell): string {
  return cell.kind === 'couch' ? `Couch ${cellLabel(cell)}` : cellLabel(cell);
}

@Component({
  selector: 'app-summary',
  imports: [MatButtonModule],
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(CinemaApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly bookings = inject(BookingStore);

  /** Identifiers of the seats in the booking; a couch contributes both of its identifiers. */
  readonly selected = signal<Selection>(new Set());

  readonly state = toSignal(
    this.route.paramMap.pipe(
      map((params) => Number(params.get('id'))),
      switchMap((id) => {
        this.selected.set(new Set(this.bookings.read()?.seats ?? []));
        return this.load(id);
      }),
    ),
    { initialValue: LOADING },
  );

  readonly items = computed<SummaryItem[]>(() => {
    const current = this.state();
    if (current.status !== 'loaded') {
      return [];
    }
    const dateTime = `${current.screening.date} ${current.screening.time}`;
    return selectedCells(current.rows, this.selected()).map((cell) => {
      const amount = priceOf(cell);
      return {
        key: cellIds(cell).join(','),
        cell,
        title: current.movie.title,
        dateTime,
        row: cell.row,
        seat: describeSeat(cell),
        amount,
        price: formatPrice(amount),
      };
    });
  });

  readonly total = computed(() => formatPrice(this.items().reduce((sum, item) => sum + item.amount, 0)));

  remove(item: SummaryItem): void {
    const current = this.state();
    if (current.status !== 'loaded') {
      return;
    }
    const next = deselectCell(this.selected(), item.cell);
    this.selected.set(next);
    this.bookings.update({ seats: [...next] });
    if (next.size === 0) {
      this.openSeatMap();
    }
  }

  back(): void {
    this.openSeatMap();
  }

  confirm(): void {
    const current = this.state();
    if (current.status === 'loaded') {
      this.router.navigate(['/screenings', current.screening.id, 'checkout']);
    }
  }

  private openSeatMap(): void {
    const current = this.state();
    if (current.status === 'loaded') {
      this.router.navigate(['/screenings', current.screening.id, 'seats']);
    }
  }

  /** Loads the screening and its movie; any failure redirects to the movie list. */
  private load(id: number): Observable<SummaryState> {
    return this.api.getScreening(id).pipe(
      switchMap((screening) =>
        this.api.getMovie(screening.movieId).pipe(
          map(
            (movie): SummaryState => ({
              status: 'loaded',
              screening,
              movie,
              rows: buildAuditorium([]),
            }),
          ),
        ),
      ),
      catchError(() => {
        this.router.navigateByUrl('/');
        return EMPTY;
      }),
      startWith(LOADING),
    );
  }
}
