import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { formatShowDate } from '../core/dates';
import { Screening } from '../core/models';
import {
  MAX_SEATS,
  ROW_COUNT,
  SeatItem,
  describeItem,
  itemsFromSeatIds,
  makeItem,
} from '../core/seats';
import { ToastService } from '../core/toast.service';

type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

interface Cell {
  item: SeatItem;
  state: SeatState;
  gridColumn: string;
  label: string;
}

interface RowView {
  row: number;
  cells: Cell[];
}

interface LegendEntry {
  state: SeatState;
  label: string;
}

const gridColumnOf = (column: number) =>
  column <= 4 ? column + 1 : column <= 20 ? column + 2 : column + 3;

const isAccessible = (row: number, column: number) => row === 1 && column >= 10 && column <= 15;

const ROW_ITEMS: SeatItem[][] = Array.from({ length: ROW_COUNT }, (_, i) => {
  const row = i + 1;
  if (row === 15) {
    return Array.from({ length: 12 }, (_, k) => makeItem(row, 2 * k + 1));
  }
  const first = row <= 10 ? 5 : 1;
  return Array.from({ length: 25 - first }, (_, k) => makeItem(row, first + k));
});

@Component({
  selector: 'app-seat-map',
  imports: [MatButtonModule],
  templateUrl: './seat-map.html',
  styleUrl: './seat-map.scss',
})
export class SeatMap {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly booking = inject(BookingService);
  private readonly screeningId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly screening = signal<Screening | null>(null);

  protected readonly legend: LegendEntry[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];

  protected readonly showDate = computed(() => {
    const s = this.screening();
    return s ? formatShowDate(s.date, s.time) : '';
  });

  private readonly selectedIds = computed(() => new Set(this.booking.booking().seats));

  protected readonly rows = computed<RowView[]>(() => {
    const occupied = new Set(this.screening()?.occupiedSeats ?? []);
    const selected = this.selectedIds();
    return ROW_ITEMS.map((items, i) => ({
      row: i + 1,
      cells: items.map((item) => {
        let state: SeatState;
        if (item.ids.some((id) => occupied.has(id))) {
          state = 'unavailable';
        } else if (item.ids.every((id) => selected.has(id))) {
          state = 'selected';
        } else if (item.kind === 'seat' && isAccessible(item.row, item.columnStart)) {
          state = 'accessible';
        } else {
          state = 'available';
        }
        const start = gridColumnOf(item.columnStart);
        return {
          item,
          state,
          gridColumn: item.kind === 'couch' ? `${start} / span 2` : String(start),
          label: describeItem(item),
        };
      }),
    }));
  });

  protected readonly seatCount = computed(() => this.booking.booking().seats.length);

  protected readonly selectionLines = computed(() => {
    const lines: { row: number; text: string }[] = [];
    for (const item of itemsFromSeatIds(this.booking.booking().seats)) {
      const last = lines[lines.length - 1];
      if (last && last.row === item.row) {
        last.text += `, ${describeItem(item)}`;
      } else {
        lines.push({ row: item.row, text: describeItem(item) });
      }
    }
    return lines.map((line) => ({ row: line.row, text: `Row ${line.row}: ${line.text}` }));
  });

  constructor() {
    if (!/^\d+$/.test(this.screeningId)) {
      this.leave();
      return;
    }
    this.api.getScreening(this.screeningId).subscribe({
      next: (screening) => {
        this.booking.startFor(screening.id);
        this.screening.set(screening);
        this.api.getMovie(screening.movieId).subscribe({ error: () => undefined });
      },
      error: () => this.leave(),
    });
  }

  protected toggle(cell: Cell): void {
    if (cell.state === 'unavailable') {
      return;
    }
    const seats = this.booking.booking().seats;
    const ids = cell.item.ids;
    if (cell.state === 'selected') {
      this.booking.setSeats(seats.filter((id) => !ids.includes(id)));
      return;
    }
    if (seats.length + ids.length > MAX_SEATS) {
      this.toast.show('Maximum 10 seats per booking');
      return;
    }
    this.booking.setSeats([...seats, ...ids]);
  }

  protected cancel(): void {
    this.booking.clear();
    this.router.navigateByUrl('/');
  }

  protected next(): void {
    if (this.seatCount() === 0) {
      return;
    }
    this.router.navigate(['/screenings', this.screeningId, 'summary']);
  }

  private leave(): void {
    this.router.navigateByUrl('/', { replaceUrl: true });
  }
}
