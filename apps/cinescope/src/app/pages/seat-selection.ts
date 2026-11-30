import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { ApiService } from '../core/api.service';
import { BookingService } from '../core/booking.service';
import { showDate } from '../core/dates';
import { Screening } from '../core/models';
import { Cell, MAX_SEATS, ROWS, gridColumn, isAccessible, panelLines } from '../core/seats';
import { ToastService } from '../core/toast.service';

type SeatState = 'available' | 'selected' | 'unavailable' | 'accessible';

@Component({
  selector: 'app-seat-selection-page',
  imports: [MatButtonModule],
  templateUrl: './seat-selection.html',
  styleUrl: './seat-selection.scss',
})
export class SeatSelectionPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  protected readonly bookingService = inject(BookingService);

  readonly id = input.required<string>();

  protected readonly rows = ROWS;
  protected readonly legend: { state: SeatState; label: string }[] = [
    { state: 'available', label: 'Available' },
    { state: 'selected', label: 'Selected' },
    { state: 'unavailable', label: 'Unavailable' },
    { state: 'accessible', label: 'Accessible' },
  ];
  protected readonly gridColumn = gridColumn;

  protected readonly screening = signal<Screening | null>(null);
  protected readonly showDate = computed(() => {
    const s = this.screening();
    return s ? showDate(s.date, s.time) : '';
  });
  private readonly occupied = computed(() => new Set(this.screening()?.occupiedSeats ?? []));
  private readonly selected = computed(() => new Set(this.bookingService.booking()?.seats ?? []));
  protected readonly lines = computed(() => panelLines(this.bookingService.items()));

  ngOnInit(): void {
    this.api
      .screening(this.id())
      .pipe(
        switchMap((screening) => this.api.movie(screening.movieId).pipe(map(() => screening))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (screening) => {
          this.bookingService.startFor(screening.id);
          this.screening.set(screening);
        },
        error: () => this.router.navigateByUrl('/'),
      });
  }

  protected state(cell: Cell): SeatState {
    if (cell.ids.some((id) => this.occupied().has(id))) return 'unavailable';
    if (cell.ids.every((id) => this.selected().has(id))) return 'selected';
    if (cell.kind === 'seat' && isAccessible(cell.row, cell.column)) return 'accessible';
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
    this.bookingService.setSeats([...current, ...cell.ids]);
  }

  protected cancel(): void {
    this.bookingService.clear();
    this.router.navigateByUrl('/');
  }

  protected next(): void {
    if (this.bookingService.seatCount() === 0) return;
    this.router.navigate(['/screenings', this.id(), 'summary']);
  }
}
