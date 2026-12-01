import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { bookingInProgressGuard, bookingPaidGuard } from './booking-guard';
import { BookingStore } from './booking-store';

const route = {
  paramMap: new Map([['id', '1']]) as unknown as ActivatedRouteSnapshot['paramMap'],
} as ActivatedRouteSnapshot;
const state = {} as RouterStateSnapshot;

function runGuard(guard: typeof bookingPaidGuard | typeof bookingInProgressGuard): unknown {
  return TestBed.runInInjectionContext(() => guard(route, state));
}

describe('booking guards', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  it('lets the confirmation open only for a paid booking', () => {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats(['R7C12']);

    const unpaid = runGuard(bookingPaidGuard);
    expect(unpaid).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(unpaid as UrlTree)).toBe('/');

    store.markPaid('anna.kowalska@example.com');
    expect(runGuard(bookingPaidGuard)).toBe(true);
  });

  it('redirects the confirmation to the movie list without any booking', () => {
    expect(TestBed.inject(Router).serializeUrl(runGuard(bookingPaidGuard) as UrlTree)).toBe('/');
  });

  it('keeps the summary and checkout closed once the booking is paid', () => {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats(['R7C12']);
    expect(runGuard(bookingInProgressGuard)).toBe(true);

    store.markPaid('anna.kowalska@example.com');
    expect(runGuard(bookingInProgressGuard)).toBeInstanceOf(UrlTree);
  });

  it('keeps a paid booking across a reload, then clears it', () => {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats(['R7C12']);
    store.markPaid('anna.kowalska@example.com');

    // A fresh store reads the booking back from sessionStorage, as after a page reload.
    TestBed.resetTestingModule();
    const reloaded = TestBed.inject(BookingStore);
    expect(reloaded.booking()?.paidEmail).toBe('anna.kowalska@example.com');
    expect(runGuard(bookingPaidGuard)).toBe(true);

    reloaded.clear();
    expect(TestBed.inject(BookingStore).booking()).toBeNull();
  });

  it('starts an empty booking for the seat map after the booking was cleared', () => {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats(['R7C12']);
    store.markPaid('anna.kowalska@example.com');
    store.clear();

    store.open(1);
    expect(store.booking()).toEqual({
      screeningId: 1,
      seats: [],
      checkout: { firstName: '', lastName: '', email: '', confirmEmail: '', phone: '', termsAccepted: false },
      paidEmail: null,
    });
  });
});
