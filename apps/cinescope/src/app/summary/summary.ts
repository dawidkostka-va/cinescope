import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, map, switchMap } from 'rxjs';
import { BookingService } from '../booking';
import { CinemaApi } from '../cinema-api';
import { cellPrice, formatPrice } from '../pricing';
import { ScreeningPage, loadScreeningPage } from '../screening-page';
import {
  AuditoriumCell,
  cellLabel,
  cellSeatIds,
  isCellSelected,
} from '../seat-selection/auditorium';

/** One selected seat or couch, as listed on the summary. */
export interface SummaryItem {
  key: string;
  row: number;
  /** Column number of a seat, or `Couch <a>-<b>` for a couch. */
  seat: string;
  price: number;
  /** Seat identifiers this item holds in the booking. */
  seatIds: string[];
}

@Component({
  imports: [MatButtonModule],
  selector: 'app-summary',
  templateUrl: './summary.html',
  styleUrl: './summary.scss',
})
export class Summary {
  private readonly api = inject(CinemaApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly bookingService = inject(BookingService);

  /** The screening and its movie; an unknown or unloadable screening redirects to `/`. */
  readonly page = toSignal<ScreeningPage | undefined>(
    this.route.paramMap.pipe(
      map((params) => Number(params.get('id'))),
      switchMap((id) =>
        loadScreeningPage(this.api, id).pipe(
          catchError(() => {
            this.router.navigateByUrl('/', { replaceUrl: true });
            return EMPTY;
          }),
        ),
      ),
    ),
  );

  /** Identifiers of the seats in the booking. */
  private readonly selectedIds = signal<ReadonlySet<string>>(
    new Set(this.bookingService.read()?.seats ?? []),
  );

  /** Selected seats and couches, ordered by row and then by column. */
  readonly items = computed<SummaryItem[]>(() => {
    const selected = this.selectedIds();
    return (this.page()?.rows ?? []).flatMap((row) =>
      row.cells
        .filter((cell) => isCellSelected(cell, selected))
        .map((cell) => this.toItem(cell)),
    );
  });

  readonly total = computed(() => this.items().reduce((sum, item) => sum + item.price, 0));

  readonly formatPrice = formatPrice;

  /** Takes a seat or couch out of the booking; removing the last one opens the seat map. */
  remove(item: SummaryItem): void {
    const page = this.page();
    if (!page) {
      return;
    }
    const remaining = [...this.selectedIds()].filter((id) => !item.seatIds.includes(id));
    this.bookingService.update({ seats: remaining });
    this.selectedIds.set(new Set(remaining));
    if (remaining.length === 0) {
      this.router.navigateByUrl(`/screenings/${page.screening.id}/seats`);
    }
  }

  back(): void {
    const page = this.page();
    if (page) {
      this.router.navigateByUrl(`/screenings/${page.screening.id}/seats`);
    }
  }

  confirm(): void {
    const page = this.page();
    if (page) {
      this.router.navigateByUrl(`/screenings/${page.screening.id}/checkout`);
    }
  }

  private toItem(cell: AuditoriumCell): SummaryItem {
    const label = cellLabel(cell);
    return {
      key: `${cell.row}-${label}`,
      row: cell.row,
      seat: cell.kind === 'couch' ? `Couch ${label}` : label,
      price: cellPrice(cell),
      seatIds: cellSeatIds(cell),
    };
  }
}
