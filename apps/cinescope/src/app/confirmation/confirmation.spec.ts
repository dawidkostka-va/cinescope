import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BookingStore } from '../booking';
import { Confirmation } from './confirmation';

describe('Confirmation', () => {
  let bookings: BookingStore;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ imports: [Confirmation], providers: [provideRouter([])] });
    bookings = TestBed.inject(BookingStore);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function render(): HTMLElement {
    const fixture = TestBed.createComponent(Confirmation);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function text(root: HTMLElement, id: string): string | null {
    return root.querySelector(`[data-testid="${id}"]`)?.textContent?.trim() ?? null;
  }

  it('shows the heading and the email address the booking was paid with', () => {
    bookings.write({ screeningId: 10, seats: ['R7C12'], paidEmail: 'anna.kowalska@example.com' });

    const root = render();

    expect(text(root, 'confirmation-heading')).toBe('Payment successful');
    expect(text(root, 'confirmation-message')).toBe(
      'Your tickets will be sent shortly to anna.kowalska@example.com',
    );
  });

  it('clears the booking and returns to the movie list on Continue', () => {
    bookings.write({ screeningId: 10, seats: ['R7C12'], paidEmail: 'anna@example.com' });
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const root = render();

    root.querySelector<HTMLButtonElement>('[data-testid="confirmation-continue-button"]')?.click();

    expect(bookings.read()).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/');
  });
});
