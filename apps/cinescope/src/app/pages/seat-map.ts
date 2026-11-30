import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { BookingItem, Movie, Screening } from '../core/models';
import { ToastService } from '../core/toast.service';
import { COUCH_ROW, MAX_SEATS, itemSeatText, itemSize, showDate } from '../core/util';

type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

type Cell =
  | { kind: 'entrance'; key: string }
  | { kind: 'aisle'; key: string }
  | { kind: 'seat'; key: string; row: number; start: number; end: number; accessible: boolean }
  | { kind: 'couch'; key: string; row: number; start: number; end: number; accessible: false };

interface RowModel {
  row: number;
  cells: Cell[];
}

function buildRows(): RowModel[] {
  const rows: RowModel[] = [];
  for (let row = 1; row <= 15; row++) {
    const cells: Cell[] = [];
    const block = (from: number, to: number) => {
      if (row === COUCH_ROW) {
        for (let c = from; c < to; c += 2) {
          cells.push({ kind: 'couch', key: `${row}-${c}`, row, start: c, end: c + 1, accessible: false });
        }
      } else {
        for (let c = from; c <= to; c++) {
          cells.push({
            kind: 'seat',
            key: `${row}-${c}`,
            row,
            start: c,
            end: c,
            accessible: row === 1 && c >= 10 && c <= 15,
          });
        }
      }
    };
    if (row >= 11) block(1, 4);
    else cells.push({ kind: 'entrance', key: `${row}-entrance` });
    cells.push({ kind: 'aisle', key: `${row}-aisle-1` });
    block(5, 20);
    cells.push({ kind: 'aisle', key: `${row}-aisle-2` });
    block(21, 24);
    rows.push({ row, cells });
  }
  return rows;
}

const LAYOUT = buildRows();

@Component({
  selector: 'app-seat-map',
  imports: [MatButton],
  templateUrl: './seat-map.html',
  styleUrl: './seat-map.scss',
})
export class SeatMap {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  protected readonly bookingService = inject(BookingService);

  protected readonly screening = signal<Screening | null>(null);
  protected readonly movie = signal<Movie | null>(null);

  protected readonly legend: { state: SeatState; label: string }[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  protected readonly subtitle = computed(() => {
    const s = this.screening();
    return s ? `Show Date: ${showDate(s.date, s.time)}` : '';
  });

  private readonly occupied = computed(() => new Set(this.screening()?.occupiedSeats ?? []));
  private readonly selectedKeys = computed(
    () => new Set(this.bookingService.items().map((i) => `${i.row}-${i.start}`)),
  );

  protected readonly rows = computed(() => {
    const occupied = this.occupied();
    const selected = this.selectedKeys();
    return LAYOUT.map((r) => ({
      row: r.row,
      cells: r.cells.map((cell) => {
        if (cell.kind === 'entrance' || cell.kind === 'aisle') return { ...cell, state: null };
        let state: SeatState = 'available';
        const unavailable = [cell.start, cell.end].some((c) => occupied.has(`R${cell.row}C${c}`));
        if (unavailable) state = 'unavailable';
        else if (selected.has(cell.key)) state = 'selected';
        else if (cell.accessible) state = 'accessible';
        return { ...cell, state };
      }),
    }));
  });

  protected readonly count = computed(() =>
    this.bookingService.items().reduce((sum, item) => sum + itemSize(item), 0),
  );
  protected readonly selectionLines = computed(() => {
    const byRow = new Map<number, BookingItem[]>();
    for (const item of this.bookingService.items()) {
      byRow.set(item.row, [...(byRow.get(item.row) ?? []), item]);
    }
    return [...byRow.entries()].map(([row, items]) => ({
      row,
      text: `Row ${row}: ${items.map(itemSeatText).join(', ')}`,
    }));
  });

  constructor() {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.api
      .screening(id)
      .pipe(
        switchMap((screening) => {
          this.screening.set(screening);
          return this.api.movie(screening.movieId);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (movie) => {
          const screening = this.screening();
          if (!screening) return;
          const booking = this.bookingService.booking();
          if (!booking || booking.paid || booking.screeningId !== screening.id) {
            this.bookingService.start(screening.id);
          }
          this.movie.set(movie);
        },
        error: () => this.router.navigateByUrl('/'),
      });
  }

  protected toggle(cell: { key: string; row: number; start: number; end: number; state: SeatState | null }): void {
    if (cell.state === 'unavailable' || cell.state === null) return;
    const items = this.bookingService.items();
    if (cell.state === 'selected') {
      this.bookingService.setItems(items.filter((i) => `${i.row}-${i.start}` !== cell.key));
      return;
    }
    const item: BookingItem = { row: cell.row, start: cell.start, end: cell.end };
    if (this.count() + itemSize(item) > MAX_SEATS) {
      this.toast.show('Maximum 10 seats per booking');
      return;
    }
    this.bookingService.setItems([...items, item]);
  }

  protected cancel(): void {
    this.bookingService.clear();
    this.router.navigateByUrl('/');
  }

  protected next(): void {
    const screening = this.screening();
    if (!screening || this.count() === 0) return;
    this.router.navigate(['/screenings', screening.id, 'summary']);
  }
}
