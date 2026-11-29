import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';
import { Api } from '../core/api';
import { BookingStore } from '../core/booking-store';
import { formatShowDate } from '../core/dates';
import { SeatItem } from '../core/models';
import { COUCH_ROW, MAX_SEATS, ROWS, isCouch, seatCount, seatKey, seatLabel } from '../core/seats';
import { ToastService } from '../core/toast';

type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

interface Cell {
  item: SeatItem;
  key: string;
  couch: boolean;
  label: string;
  columnEnd: number;
  accessible: boolean;
}

interface Block {
  width: number;
  cells: Cell[];
}

interface RowModel {
  row: number;
  blocks: Block[];
}

const SEAT_WIDTH = 32;
const SEAT_GAP = 4;
const blockWidth = (columns: number): number => columns * SEAT_WIDTH + (columns - 1) * SEAT_GAP;

function buildRow(row: number): RowModel {
  const makeCell = (column: number): Cell => {
    const item = { row, column };
    return {
      item,
      key: seatKey(item),
      couch: isCouch(item),
      label: seatLabel(item),
      columnEnd: isCouch(item) ? column + 1 : column,
      accessible: row === 1 && column >= 10 && column <= 15,
    };
  };
  const range = (from: number, to: number, step: number): Cell[] => {
    const cells: Cell[] = [];
    for (let column = from; column <= to; column += step) {
      cells.push(makeCell(column));
    }
    return cells;
  };
  const step = row === COUCH_ROW ? 2 : 1;
  const hasEntrance = row <= 10;
  return {
    row,
    blocks: [
      { width: blockWidth(4), cells: hasEntrance ? [] : range(1, 4, step) },
      { width: blockWidth(16), cells: range(5, 20, step) },
      { width: blockWidth(4), cells: range(21, 24, step) },
    ],
  };
}

const COLOURS: Record<SeatState, string> = {
  available: '#2E7D32',
  selected: '#F9A825',
  unavailable: '#C62828',
  accessible: '#1565C0',
};

@Component({
  selector: 'app-seat-selection',
  imports: [MatButtonModule],
  templateUrl: './seat-selection.html',
  styleUrl: './seat-selection.scss',
})
export class SeatSelection {
  readonly id = input.required<string>();

  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly store = inject(BookingStore);
  private readonly toast = inject(ToastService);

  protected readonly rows = Array.from({ length: ROWS }, (_, i) => buildRow(i + 1));
  protected readonly legend: { state: SeatState; label: string }[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];
  protected readonly colours = COLOURS;

  protected readonly screening = toSignal(
    toObservable(this.id).pipe(
      switchMap((id) => this.api.screening(id)),
      tap((screening) => this.store.open(screening.id)),
      catchError(() => {
        this.router.navigateByUrl('/');
        return EMPTY;
      }),
    ),
  );

  protected readonly showDate = computed(() => {
    const screening = this.screening();
    return screening ? formatShowDate(screening.date, screening.time) : '';
  });

  private readonly occupied = computed(() => new Set(this.screening()?.occupiedSeats ?? []));
  private readonly selection = computed(() => this.store.booking()?.seats ?? []);
  private readonly selectedKeys = computed(() => new Set(this.selection().map(seatKey)));

  protected readonly count = computed(() => seatCount(this.selection()));

  protected readonly selectedLines = computed(() => {
    const byRow = new Map<number, SeatItem[]>();
    for (const item of this.selection()) {
      byRow.set(item.row, [...(byRow.get(item.row) ?? []), item]);
    }
    return [...byRow.entries()]
      .sort(([a], [b]) => a - b)
      .map(([row, items]) => ({
        row,
        text: `Row ${row}: ${items
          .sort((a, b) => a.column - b.column)
          .map(seatLabel)
          .join(', ')}`,
      }));
  });

  protected stateOf(cell: Cell): SeatState {
    const occupied = this.occupied();
    const unavailable = cell.couch
      ? occupied.has(`R${cell.item.row}C${cell.item.column}`) || occupied.has(`R${cell.item.row}C${cell.columnEnd}`)
      : occupied.has(`R${cell.item.row}C${cell.item.column}`);
    if (unavailable) {
      return 'unavailable';
    }
    if (this.selectedKeys().has(cell.key)) {
      return 'selected';
    }
    return cell.accessible ? 'accessible' : 'available';
  }

  protected toggle(cell: Cell): void {
    const state = this.stateOf(cell);
    if (state === 'unavailable') {
      return;
    }
    if (state !== 'selected' && seatCount(this.selection()) + (cell.couch ? 2 : 1) > MAX_SEATS) {
      this.toast.show('Maximum 10 seats per booking');
      return;
    }
    this.store.toggleSeat(cell.item);
  }

  protected cancel(): void {
    this.store.clear();
    this.router.navigateByUrl('/');
  }

  protected next(): void {
    if (this.selection().length > 0) {
      this.router.navigate(['/screenings', this.id(), 'summary']);
    }
  }
}
