import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { BookingStore } from '../booking';
import { Confirmation } from './confirmation';

describe('Confirmation', () => {
  let fixture: ComponentFixture<Confirmation>;
  let router: Router;

  const query = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Confirmation],
      providers: [provideRouter([])],
    }).compileComponents();
    router = TestBed.inject(Router);
  });

  /** Pays a booking for screening 1 with the given email and renders the confirmation. */
  function renderPaid(email: string): void {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats(['R7C12']);
    store.markPaid(email);
    fixture = TestBed.createComponent(Confirmation);
    fixture.detectChanges();
  }

  it('shows the heading and the message with the email address', () => {
    renderPaid('anna.kowalska@example.com');

    expect(query('confirmation-heading')?.textContent).toBe('Payment successful');
    expect(query('confirmation-message')?.textContent).toBe(
      'Your tickets will be sent shortly to anna.kowalska@example.com',
    );
  });

  it('Continue clears the booking and navigates to the movie list', () => {
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    renderPaid('anna@example.com');
    const store = TestBed.inject(BookingStore);

    (query('confirmation-continue-button') as HTMLElement).click();

    expect(store.booking()).toBeNull();
    expect(sessionStorage.getItem('cinescope.booking')).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('after Continue, the seat map of the same screening starts with no seats selected', () => {
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    renderPaid('anna@example.com');
    (query('confirmation-continue-button') as HTMLElement).click();

    const store = TestBed.inject(BookingStore);
    store.open(1);
    expect(store.booking()).toEqual({ screeningId: 1, seats: [] });
  });
});
