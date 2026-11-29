import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, of, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { formatShowDate } from '../core/dates';
import { Movie, Screening } from '../core/models';
import {
  COLUMNS,
  COUCH_ROW,
  MAX_SEATS,
  ROWS,
  SeatState,
  isAccessible,
  isEntranceSeat,
  ticketIds,
  ticketsFromSeats,
} from '../core/seats';
import { ToastService } from '../core/toast.service';

interface CellLayout {
  key: string;
  kind: 'seat' | 'couch' | 'aisle';
  gridColumn: number;
  column: number;
  columnEnd: number;
  ids: string[];
}

interface Cell extends CellLayout {
  state: SeatState;
}

const FIRST_AISLE_COLUMN = 6;
const SECOND_AISLE_COLUMN = 23;
const LEFT_LABEL_COLUMN = 1;
const RIGHT_LABEL_COLUMN = 28;

function gridColumn(column: number): number {
  if (column <= 4) {
    return column + 1;
  }
  return column <= 20 ? column + 2 : column + 3;
}

function buildRow(row: number): CellLayout[] {
  const cells: CellLayout[] = [];
  const aisle = (column: number): CellLayout => ({
    key: `aisle-${column}`,
    kind: 'aisle',
    gridColumn: column,
    column: 0,
    columnEnd: 0,
    ids: [],
  });
  const step = row === COUCH_ROW ? 2 : 1;
  for (let column = 1; column <= COLUMNS; column += step) {
    if (isEntranceSeat(row, column)) {
      continue;
    }
    cells.push({
      key: `${row}-${column}`,
      kind: row === COUCH_ROW ? 'couch' : 'seat',
      gridColumn: gridColumn(column),
      column,
      columnEnd: column + step - 1,
      ids: ticketIds(row, column),
    });
  }
  cells.push(aisle(FIRST_AISLE_COLUMN), aisle(SECOND_AISLE_COLUMN));
  return cells;
}

const LAYOUT = Array.from({ length: ROWS }, (_, i) => ({ number: i + 1, cells: buildRow(i + 1) }));

@Component({
  selector: 'app-seat-selection',
  imports: [MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './seat-selection.html',
  styleUrl: './seat-selection.scss',
})
export class SeatSelection {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly booking = inject(BookingService);
  private readonly toast = inject(ToastService);

  protected readonly leftLabelColumn = LEFT_LABEL_COLUMN;
  protected readonly rightLabelColumn = RIGHT_LABEL_COLUMN;
  protected readonly legend: { state: SeatState; label: string }[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  protected readonly screening = signal<Screening | null>(null);
  protected readonly movie = signal<Movie | null>(null);
  protected readonly ready = signal(false);

  protected readonly subtitle = computed(() => {
    const screening = this.screening();
    return screening ? `Show Date: ${formatShowDate(screening.date, screening.time)}` : '';
  });

  protected readonly rows = computed(() => {
    const occupied = new Set(this.screening()?.occupiedSeats ?? []);
    const selected = new Set(this.booking.seats());
    return LAYOUT.map((row) => ({
      number: row.number,
      cells: row.cells.map<Cell>((cell) => {
        let state: SeatState = 'available';
        if (cell.ids.some((id) => occupied.has(id))) {
          state = 'unavailable';
        } else if (cell.ids.length > 0 && cell.ids.every((id) => selected.has(id))) {
          state = 'selected';
        } else if (cell.kind === 'seat' && isAccessible(row.number, cell.column)) {
          state = 'accessible';
        }
        return { ...cell, state };
      }),
    }));
  });

  protected readonly selectedCount = computed(() => this.booking.seats().length);

  protected readonly selectedRows = computed(() => {
    const lines = new Map<number, string[]>();
    for (const ticket of ticketsFromSeats(this.booking.seats())) {
      const text = ticket.couch
        ? `${ticket.columnStart}-${ticket.columnEnd}`
        : String(ticket.columnStart);
      lines.set(ticket.row, [...(lines.get(ticket.row) ?? []), text]);
    }
    return [...lines].map(([row, seats]) => ({ row, text: `Row ${row}: ${seats.join(', ')}` }));
  });

  constructor() {
    this.api
      .screening(this.route.snapshot.paramMap.get('id') ?? '')
      .pipe(
        switchMap((screening) =>
          forkJoin({ screening: of(screening), movie: this.api.movie(screening.movieId) }),
        ),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: ({ screening, movie }) => {
          this.booking.start(screening.id);
          this.screening.set(screening);
          this.movie.set(movie);
          this.ready.set(true);
        },
        error: () => this.router.navigateByUrl('/'),
      });
  }

  protected toggle(cell: Cell): void {
    if (cell.state === 'unavailable') {
      return;
    }
    const current = this.booking.seats();
    if (cell.state === 'selected') {
      this.booking.setSeats(current.filter((id) => !cell.ids.includes(id)));
    } else if (current.length + cell.ids.length > MAX_SEATS) {
      this.toast.show('Maximum 10 seats per booking');
    } else {
      this.booking.setSeats([...current, ...cell.ids]);
    }
  }

  protected cancel(): void {
    this.booking.clear();
    this.router.navigateByUrl('/');
  }

  protected continue(): void {
    const screening = this.screening();
    if (screening && this.booking.seats().length > 0) {
      this.router.navigate(['/screenings', screening.id, 'summary']);
    }
  }
}
