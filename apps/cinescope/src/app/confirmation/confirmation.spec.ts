import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { confirmationGuard } from '../booking';
import { Confirmation } from './confirmation';

const STORAGE_KEY = 'cinescope.booking';

describe('Confirmation', () => {
  let fixture: ComponentFixture<Confirmation>;
  let router: Router;

  const text = (testId: string): string | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`)?.textContent?.trim() ?? null;

  function createConfirmation(booking: object): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(booking));
    fixture = TestBed.createComponent(Confirmation);
    fixture.detectChanges();
  }

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    createConfirmation({
      screeningId: 1,
      seats: ['R7C12'],
      paidEmail: 'anna.kowalska@example.com',
    });
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('shows the heading and the message with the customer email', () => {
    expect(text('confirmation-heading')).toBe('Payment successful');
    expect(text('confirmation-message')).toBe('Your tickets will be sent shortly to anna.kowalska@example.com');
  });

  it('clears the booking and returns to the movie list on Continue', () => {
    fixture.nativeElement.querySelector('[data-testid="confirmation-continue-button"]').click();

    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  describe('confirmationGuard', () => {
    const guard = (): boolean | UrlTree =>
      TestBed.runInInjectionContext(() =>
        confirmationGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
      ) as boolean | UrlTree;

    it('lets a paid booking through', () => {
      expect(guard()).toBe(true);
    });

    it('redirects to the movie list without a booking', () => {
      sessionStorage.clear();
      expect(String(guard())).toBe('/');
    });

    it('redirects to the movie list while the booking is unpaid', () => {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ screeningId: 1, seats: ['R7C12'] }));
      expect(String(guard())).toBe('/');
    });
  });
});
