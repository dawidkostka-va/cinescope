import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { formatShowDate } from '../core/dates';
import { Screening } from '../core/models';
import { COUCH_ROW, ROW_COUNT, seatId } from '../core/seats';
import { ToastService } from '../core/toast.service';

type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

interface Cell {
  key: string;
  kind: 'label-left' | 'label-right' | 'aisle' | 'seat' | 'couch';
  row: number;
  colStart: number;
  colEnd: number;
  gridColumn: string;
  ids: string[];
}

interface RowView {
  row: number;
  cells: (Cell & { state: SeatState })[];
}

const LEGEND: { state: SeatState; label: string }[] = [
  { state: 'available', label: 'Available' },
  { state: 'selected', label: 'Selected' },
  { state: 'unavailable', label: 'Unavailable' },
  { state: 'accessible', label: 'Accessible' },
];

const track = (col: number) => (col <= 4 ? col + 1 : col <= 20 ? col + 2 : col + 3);

function buildRows(): { row: number; cells: Cell[] }[] {
  const rows = [];
  for (let row = 1; row <= ROW_COUNT; row++) {
    const cells: Cell[] = [];
    const base = { row, colStart: 0, colEnd: 0, ids: [] as string[] };
    cells.push({ ...base, key: 'll', kind: 'label-left', gridColumn: '1' });
    const addAisle = (key: string, column: number) =>
      cells.push({ ...base, key, kind: 'aisle', gridColumn: String(column) });
    const addSeats = (from: number, to: number) => {
      if (row === COUCH_ROW) {
        for (let c = from; c < to; c += 2) {
          cells.push({
            key: `c${c}`,
            kind: 'couch',
            row,
            colStart: c,
            colEnd: c + 1,
            gridColumn: `${track(c)} / span 2`,
            ids: [seatId(row, c), seatId(row, c + 1)],
          });
        }
      } else {
        for (let c = from; c <= to; c++) {
          cells.push({
            key: `s${c}`,
            kind: 'seat',
            row,
            colStart: c,
            colEnd: c,
            gridColumn: String(track(c)),
            ids: [seatId(row, c)],
          });
        }
      }
    };
    if (row >= 11) addSeats(1, 4);
    addAisle('a1', 6);
    addSeats(5, 20);
    addAisle('a2', 23);
    addSeats(21, 24);
    cells.push({ ...base, key: 'lr', kind: 'label-right', gridColumn: '28' });
    rows.push({ row, cells });
  }
  return rows;
}

const ROWS = buildRows();

@Component({
  selector: 'app-seat-map',
  imports: [MatButtonModule],
  templateUrl: './seat-map.html',
  styleUrl: './seat-map.scss',
})
export class SeatMapComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly booking = inject(BookingService);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly legend = LEGEND;
  protected readonly screening = signal<Screening | null>(null);
  protected readonly showDate = computed(() => {
    const s = this.screening();
    return s ? formatShowDate(s.date, s.time) : '';
  });

  protected readonly rows = computed<RowView[]>(() => {
    const occupied = new Set(this.screening()?.occupiedSeats ?? []);
    const selected = new Set(this.booking.state().seats);
    return ROWS.map(({ row, cells }) => ({
      row,
      cells: cells.map((cell) => ({ ...cell, state: this.stateOf(cell, occupied, selected) })),
    }));
  });

  protected readonly selection = computed(() => {
    const byRow = new Map<number, string[]>();
    for (const item of this.booking.items()) {
      const text = item.couch ? `${item.colStart}-${item.colEnd}` : String(item.colStart);
      byRow.set(item.row, [...(byRow.get(item.row) ?? []), text]);
    }
    return [...byRow.entries()].map(([row, seats]) => ({ row, text: `Row ${row}: ${seats.join(', ')}` }));
  });

  constructor() {
    this.api
      .screening(this.id)
      .pipe(
        switchMap((screening) => this.api.movie(screening.movieId).pipe(map(() => screening))),
      )
      .subscribe({
        next: (screening) => {
          const state = this.booking.state();
          if (state.paid || state.screeningId !== screening.id) this.booking.start(screening.id);
          this.screening.set(screening);
        },
        error: () => this.router.navigateByUrl('/'),
      });
  }

  private stateOf(cell: Cell, occupied: Set<string>, selected: Set<string>): SeatState {
    if (cell.kind !== 'seat' && cell.kind !== 'couch') return 'available';
    if (cell.ids.some((id) => occupied.has(id))) return 'unavailable';
    if (cell.ids.every((id) => selected.has(id))) return 'selected';
    if (cell.kind === 'seat' && cell.row === 1 && cell.colStart >= 10 && cell.colStart <= 15) return 'accessible';
    return 'available';
  }

  protected click(cell: Cell & { state: SeatState }): void {
    if (cell.state === 'unavailable') return;
    if (!this.booking.toggle(cell.ids)) this.toast.show('Maximum 10 seats per booking');
  }

  protected cancel(): void {
    this.booking.clear();
    this.router.navigateByUrl('/');
  }

  protected continue(): void {
    if (this.booking.state().seats.length === 0) return;
    this.router.navigate(['/screenings', this.id, 'summary']);
  }
}
