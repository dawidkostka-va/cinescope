import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, map, switchMap, tap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { showDate } from '../core/dates';
import { Screening } from '../core/models';
import {
  COLUMN_COUNT,
  COUCH_ROW,
  MAX_SEATS,
  ROW_COUNT,
  SeatState,
  isAccessible,
  itemKey,
  makeItem,
  seatId,
} from '../core/seats';
import { ToastService } from '../core/toast.service';

interface Cell {
  kind: 'seat' | 'couch' | 'aisle' | 'entrance';
  row: number;
  columnStart: number;
  columnEnd: number;
}

interface RowModel {
  row: number;
  cells: Cell[];
}

const LEGEND: { state: SeatState; label: string }[] = [
  { state: 'available', label: 'Available' },
  { state: 'selected', label: 'Selected' },
  { state: 'unavailable', label: 'Unavailable' },
  { state: 'accessible', label: 'Accessible' },
];

function buildRows(): RowModel[] {
  const rows: RowModel[] = [];
  for (let row = 1; row <= ROW_COUNT; row++) {
    const cells: Cell[] = [];
    const aisle = (): Cell => ({ kind: 'aisle', row, columnStart: 0, columnEnd: 0 });
    const place = (from: number, to: number) => {
      if (row === COUCH_ROW) {
        for (let c = from; c < to; c += 2)
          cells.push({ kind: 'couch', row, columnStart: c, columnEnd: c + 1 });
      } else {
        for (let c = from; c <= to; c++)
          cells.push({ kind: 'seat', row, columnStart: c, columnEnd: c });
      }
    };
    if (row <= 10) cells.push({ kind: 'entrance', row, columnStart: 0, columnEnd: 0 });
    else place(1, 4);
    cells.push(aisle());
    place(5, 20);
    cells.push(aisle());
    place(21, COLUMN_COUNT);
    rows.push({ row, cells });
  }
  return rows;
}

@Component({
  selector: 'app-seat-map',
  imports: [MatButtonModule],
  templateUrl: './seat-map.html',
  styleUrl: './seat-map.scss',
})
export class SeatMap {
  private readonly api = inject(ApiService);
  private readonly bookingService = inject(BookingService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly rows = buildRows();
  protected readonly legend = LEGEND;

  protected readonly screening = signal<Screening | null>(null);
  protected readonly showDate = computed(() => {
    const screening = this.screening();
    return screening ? showDate(screening) : '';
  });

  private readonly occupied = computed(() => new Set(this.screening()?.occupiedSeats ?? []));
  private readonly selectedKeys = computed(
    () => new Set(this.bookingService.items().map((i) => itemKey(i.row, i.columnStart))),
  );

  protected readonly count = this.bookingService.seatCount;
  protected readonly lines = computed(() => {
    const byRow = new Map<number, string[]>();
    for (const item of this.bookingService.items()) {
      const text = item.couch ? `${item.columnStart}-${item.columnEnd}` : String(item.columnStart);
      byRow.set(item.row, [...(byRow.get(item.row) ?? []), text]);
    }
    return [...byRow.entries()].map(([row, seats]) => ({
      row,
      text: `Row ${row}: ${seats.join(', ')}`,
    }));
  });

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id') ?? ''),
        tap(() => this.screening.set(null)),
        switchMap((id) =>
          this.api.getScreening(id).pipe(
            switchMap((screening) =>
              this.api.getMovie(screening.movieId).pipe(map(() => screening)),
            ),
            catchError(() => {
              this.router.navigateByUrl('/');
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((screening) => {
        this.bookingService.startFor(screening.id);
        this.screening.set(screening);
      });
  }

  protected state(cell: Cell): SeatState {
    const ids =
      cell.kind === 'couch'
        ? [seatId(cell.row, cell.columnStart), seatId(cell.row, cell.columnEnd)]
        : [seatId(cell.row, cell.columnStart)];
    if (ids.some((id) => this.occupied().has(id))) return 'unavailable';
    if (this.selectedKeys().has(itemKey(cell.row, cell.columnStart))) return 'selected';
    if (cell.kind === 'seat' && isAccessible(cell.row, cell.columnStart)) return 'accessible';
    return 'available';
  }

  protected click(cell: Cell): void {
    const state = this.state(cell);
    if (state === 'unavailable') return;
    const item = makeItem(cell.row, cell.columnStart);
    if (state !== 'selected' && this.bookingService.seatCount() + item.ids.length > MAX_SEATS) {
      this.toast.show('Maximum 10 seats per booking');
      return;
    }
    this.bookingService.toggle(item);
  }

  protected cancel(): void {
    this.bookingService.clear();
    this.router.navigateByUrl('/');
  }

  protected next(): void {
    const screening = this.screening();
    if (!screening || this.bookingService.seatCount() === 0) return;
    this.router.navigate(['/screenings', screening.id, 'summary']);
  }
}
