import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { switchMap, forkJoin, of } from 'rxjs';
import { ApiService } from '../core/api.service';
import { showDate } from '../core/dates';
import { BookingService } from '../core/booking.service';
import { Movie, Screening } from '../core/models';
import { COUCH_ROW, itemsFromIds, makeItem, MAX_SEATS, ROWS } from '../core/seats';
import { ToastService } from '../core/toast.service';

type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

interface Cell {
  row: number;
  colStart: number;
  colEnd: number;
  couch: boolean;
  ids: string[];
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

function cellsFor(row: number, from: number, to: number): Cell[] {
  if (row === COUCH_ROW) {
    return range(from, to)
      .filter((c) => c % 2 === 1)
      .map((c) => ({ row, colStart: c, colEnd: c + 1, couch: true, ids: makeItem(row, c).ids }));
  }
  return range(from, to).map((c) => ({
    row,
    colStart: c,
    colEnd: c,
    couch: false,
    ids: makeItem(row, c).ids,
  }));
}

const LEGEND: { state: SeatState; label: string }[] = [
  { state: 'available', label: 'Available' },
  { state: 'selected', label: 'Selected' },
  { state: 'unavailable', label: 'Unavailable' },
  { state: 'accessible', label: 'Accessible' },
];

@Component({
  selector: 'app-seat-map',
  imports: [MatButtonModule, NgTemplateOutlet],
  templateUrl: './seat-map.html',
  styleUrl: './seat-map.scss',
})
export class SeatMapComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly bookingService = inject(BookingService);
  private readonly toast = inject(ToastService);

  protected readonly legend = LEGEND;
  protected readonly screening = signal<Screening | null>(null);
  protected readonly movie = signal<Movie | null>(null);
  private readonly screeningId = Number(this.route.snapshot.paramMap.get('id'));

  protected readonly rows = range(1, ROWS).map((row) => ({
    row,
    left: row > 10 ? cellsFor(row, 1, 4) : null,
    middle: cellsFor(row, 5, 20),
    right: cellsFor(row, 21, 24),
  }));

  private readonly occupied = computed(() => new Set(this.screening()?.occupiedSeats ?? []));
  private readonly selected = computed(() => new Set(this.bookingService.booking()?.seats ?? []));
  protected readonly selectedItems = this.bookingService.items;
  protected readonly selectedCount = computed(
    () => this.bookingService.booking()?.seats.length ?? 0,
  );

  protected readonly subtitle = computed(() => {
    const s = this.screening();
    return s ? `Show Date: ${showDate(s.date, s.time)}` : '';
  });

  protected readonly summaryRows = computed(() => {
    const byRow = new Map<number, string[]>();
    for (const item of this.selectedItems()) {
      const text = item.couch ? `${item.colStart}-${item.colEnd}` : String(item.colStart);
      byRow.set(item.row, [...(byRow.get(item.row) ?? []), text]);
    }
    return [...byRow.entries()].map(([row, seats]) => ({
      row,
      text: `Row ${row}: ${seats.join(', ')}`,
    }));
  });

  constructor() {
    this.api
      .screening(this.screeningId)
      .pipe(
        switchMap((screening) =>
          forkJoin({ screening: of(screening), movie: this.api.movie(screening.movieId) }),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe({
        next: ({ screening, movie }) => {
          this.bookingService.open(screening.id);
          this.screening.set(screening);
          this.movie.set(movie);
        },
        error: () => this.router.navigateByUrl('/'),
      });
  }

  protected state(cell: Cell): SeatState {
    if (cell.ids.some((id) => this.occupied().has(id))) return 'unavailable';
    if (this.selected().has(cell.ids[0])) return 'selected';
    if (cell.row === 1 && cell.colStart >= 10 && cell.colStart <= 15) return 'accessible';
    return 'available';
  }

  protected toggle(cell: Cell): void {
    const state = this.state(cell);
    if (state === 'unavailable') return;
    const current = this.bookingService.booking()?.seats ?? [];
    if (state === 'selected') {
      this.bookingService.setSeats(current.filter((id) => !cell.ids.includes(id)));
      return;
    }
    if (current.length + cell.ids.length > MAX_SEATS) {
      this.toast.show('Maximum 10 seats per booking');
      return;
    }
    this.bookingService.setSeats(
      itemsFromIds([...current, ...cell.ids]).flatMap((item) => item.ids),
    );
  }

  protected cancel(): void {
    this.bookingService.clear();
    this.router.navigateByUrl('/');
  }

  protected next(): void {
    if (this.selectedCount() === 0) return;
    this.router.navigate(['/screenings', this.screeningId, 'summary']);
  }
}
