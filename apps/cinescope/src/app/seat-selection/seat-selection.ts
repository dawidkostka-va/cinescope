import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, map, switchMap } from 'rxjs';
import { ApiService } from '../api';
import { BookingService } from '../booking';
import { formatShowDate } from '../dates';
import { Movie, Screening } from '../models';
import { COUCH_ROW, seatId } from '../seats';
import { ToastService } from '../toast';

type SeatState = 'available' | 'unavailable' | 'accessible' | 'selected';
type CouchState = 'available' | 'unavailable' | 'selected';

interface SeatCell {
  kind: 'seat';
  /** Identifiers the cell occupies: one for a seat. */
  ids: string[];
  column: number;
  state: SeatState;
}

interface CouchCell {
  kind: 'couch';
  /** Identifiers the cell occupies: two for a couch. */
  ids: string[];
  start: number;
  end: number;
  state: CouchState;
}

interface AisleCell {
  kind: 'aisle';
}

/** The empty space at the left of rows 1 to 10 (the entrance). */
interface EntranceCell {
  kind: 'entrance';
}

type Cell = SeatCell | CouchCell | AisleCell | EntranceCell;

interface AuditoriumRow {
  row: number;
  cells: Cell[];
}

interface SeatMapView {
  screening: Screening;
  movie: Movie;
}

interface SelectedRowLine {
  row: number;
  seats: string[];
}

interface LegendItem {
  state: SeatState;
  label: string;
}

const ROW_COUNT = 15;
const UPPER_ROWS_END = 10;
const ACCESSIBLE_ROW = 1;
const ACCESSIBLE_FIRST_COLUMN = 10;
const ACCESSIBLE_LAST_COLUMN = 15;
const MAX_SELECTED_SEATS = 10;

const LEGEND: LegendItem[] = [
  { state: 'available', label: 'Available' },
  { state: 'selected', label: 'Selected' },
  { state: 'unavailable', label: 'Unavailable' },
  { state: 'accessible', label: 'Accessible' },
];

function seatState(
  row: number,
  column: number,
  occupied: ReadonlySet<string>,
  selected: ReadonlySet<string>,
): SeatState {
  const id = seatId(row, column);
  if (selected.has(id)) {
    return 'selected';
  }
  if (occupied.has(id)) {
    return 'unavailable';
  }
  const accessible =
    row === ACCESSIBLE_ROW && column >= ACCESSIBLE_FIRST_COLUMN && column <= ACCESSIBLE_LAST_COLUMN;
  return accessible ? 'accessible' : 'available';
}

/** A couch is unavailable when either of its two identifiers is occupied. */
function couchState(ids: string[], occupied: ReadonlySet<string>, selected: ReadonlySet<string>): CouchState {
  if (ids.every((id) => selected.has(id))) {
    return 'selected';
  }
  return ids.some((id) => occupied.has(id)) ? 'unavailable' : 'available';
}

/** The cells of one row from left to right: entrance or block 1, aisle, block 2, aisle, block 3. */
function rowCells(row: number, occupied: ReadonlySet<string>, selected: ReadonlySet<string>): Cell[] {
  const isCouchRow = row === COUCH_ROW;
  const block = (from: number, to: number): Cell[] => {
    const cells: Cell[] = [];
    for (let column = from; column <= to; column += isCouchRow ? 2 : 1) {
      if (isCouchRow) {
        const ids = [seatId(row, column), seatId(row, column + 1)];
        cells.push({ kind: 'couch', ids, start: column, end: column + 1, state: couchState(ids, occupied, selected) });
      } else {
        cells.push({
          kind: 'seat',
          ids: [seatId(row, column)],
          column,
          state: seatState(row, column, occupied, selected),
        });
      }
    }
    return cells;
  };
  const aisle: AisleCell = { kind: 'aisle' };
  const leftBlock: Cell[] = row <= UPPER_ROWS_END ? [{ kind: 'entrance' }] : block(1, 4);
  return [...leftBlock, aisle, ...block(5, 20), aisle, ...block(21, 24)];
}

function buildRows(occupied: ReadonlySet<string>, selected: ReadonlySet<string>): AuditoriumRow[] {
  return Array.from({ length: ROW_COUNT }, (_, index) => ({
    row: index + 1,
    cells: rowCells(index + 1, occupied, selected),
  }));
}

/** The label of a selected cell in the selected-seats panel: `12` for a seat, `3-4` for a couch. */
function selectedLabel(cell: Cell): string[] {
  if (cell.kind === 'seat' && cell.state === 'selected') {
    return [String(cell.column)];
  }
  if (cell.kind === 'couch' && cell.state === 'selected') {
    return [`${cell.start}-${cell.end}`];
  }
  return [];
}

@Component({
  selector: 'app-seat-selection',
  imports: [MatButtonModule],
  templateUrl: './seat-selection.html',
  styleUrl: './seat-selection.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatSelection {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly bookings = inject(BookingService);

  private readonly view = signal<SeatMapView | null>(null);

  /** Identifiers of the selected seats; a couch contributes both of its identifiers. */
  private readonly selected = signal<ReadonlySet<string>>(new Set());

  readonly legend = LEGEND;

  readonly seatMap = computed(() => {
    const current = this.view();
    if (!current) {
      return null;
    }
    const { screening } = current;
    return {
      showDate: formatShowDate(screening.date, screening.time),
      rows: buildRows(new Set(screening.occupiedSeats), this.selected()),
    };
  });

  readonly selectedCount = computed(() => this.selected().size);

  /** The selected-seats panel: one line per row that has a selection, rows ascending. */
  readonly selectedRows = computed<SelectedRowLine[]>(() =>
    (this.seatMap()?.rows ?? [])
      .map((row) => ({ row: row.row, seats: row.cells.flatMap(selectedLabel) }))
      .filter((line) => line.seats.length > 0),
  );

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => Number(params.get('id'))),
        switchMap((id) => this.loadScreening(id)),
        takeUntilDestroyed(),
      )
      .subscribe((loaded) => {
        this.view.set(loaded);
        const booking = this.bookings.resumeOrStart(loaded.screening.id);
        this.selected.set(new Set(booking.seats));
      });
  }

  /** Selects an available seat or couch, or deselects it when it is fully selected. */
  toggle(cell: SeatCell | CouchCell): void {
    if (cell.state === 'unavailable') {
      return;
    }
    const current = this.selected();
    if (cell.ids.every((id) => current.has(id))) {
      this.updateSelection(new Set([...current].filter((id) => !cell.ids.includes(id))));
      return;
    }
    const added = cell.ids.filter((id) => !current.has(id));
    if (current.size + added.length > MAX_SELECTED_SEATS) {
      this.toast.show('Maximum 10 seats per booking');
      return;
    }
    this.updateSelection(new Set([...current, ...added]));
  }

  /** Clears the booking and returns to the movie list. */
  cancel(): void {
    this.bookings.clear();
    void this.router.navigate(['/']);
  }

  /** Opens the summary; does nothing without a selected seat. */
  proceed(): void {
    const screeningId = this.view()?.screening.id;
    if (screeningId === undefined || this.selectedCount() === 0) {
      return;
    }
    void this.router.navigate(['/screenings', screeningId, 'summary']);
  }

  /** Shows the new selection and keeps it in the booking. */
  private updateSelection(next: Set<string>): void {
    const screeningId = this.view()?.screening.id;
    if (screeningId === undefined) {
      return;
    }
    this.selected.set(next);
    this.bookings.setSeats(screeningId, [...next]);
  }

  /** Loads the screening and its movie; any failure redirects to the movie list. */
  private loadScreening(id: number) {
    return this.api.getScreeningDetails(id).pipe(
      catchError(() => {
        void this.router.navigate(['/']);
        return EMPTY;
      }),
    );
  }
}
