import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BookingStore, bookingInProgressGuard, bookingPaidGuard } from './booking';
import { SeatUnit } from './selection';

const STORAGE_KEY = 'cinescope.booking';
const seat = (row: number, column: number): SeatUnit => ({
  row,
  columnStart: column,
  columnEnd: column,
});

describe('BookingStore', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('keeps the booking of the same screening and replaces the booking of another', () => {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats([seat(7, 12)]);

    store.open(1);
    expect(store.seats()).toEqual([seat(7, 12)]);

    store.open(2);
    expect(store.booking()).toEqual({ screeningId: 2, seats: [] });
  });

  it('keeps the seats in sessionStorage so a new instance restores them', () => {
    TestBed.inject(BookingStore).open(1);
    TestBed.inject(BookingStore).setSeats([seat(7, 12)]);
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual({
      screeningId: 1,
      seats: [seat(7, 12)],
    });

    TestBed.resetTestingModule();
    expect(TestBed.inject(BookingStore).booking()).toEqual({
      screeningId: 1,
      seats: [seat(7, 12)],
    });
  });

  it('discards a paid booking when its screening is opened again', () => {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats([seat(7, 12)]);
    store.markPaid('anna@example.com');
    store.open(1);
    expect(store.booking()).toEqual({ screeningId: 1, seats: [] });
  });

  it('ignores checkout values once the booking is paid', () => {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats([seat(7, 12)]);
    store.markPaid('anna@example.com');
    store.setCheckout({
      firstName: 'Anna',
      lastName: 'Kowalska',
      email: 'anna@example.com',
      confirmEmail: 'anna@example.com',
      phone: '',
      terms: true,
    });
    expect(store.booking()?.checkout).toBeUndefined();
  });

  it('clears the booking from memory and from sessionStorage', () => {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.clear();
    expect(store.booking()).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('bookingInProgressGuard', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  const run = (screeningId: string): unknown =>
    TestBed.runInInjectionContext(() =>
      bookingInProgressGuard(
        { paramMap: convertToParamMap({ id: screeningId }) } as ActivatedRouteSnapshot,
        {} as never,
      ),
    );

  it('allows a booking with seats for the screening in the URL', () => {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats([seat(7, 12)]);
    expect(run('1')).toBe(true);
  });

  it('redirects to the movie list for a paid booking', () => {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats([seat(7, 12)]);
    store.markPaid('anna@example.com');
    const router = TestBed.inject(Router);
    expect(router.serializeUrl(run('1') as ReturnType<Router['createUrlTree']>)).toBe('/');
  });

  it('redirects to the movie list without a booking, for another screening or without seats', () => {
    const router = TestBed.inject(Router);
    expect(router.serializeUrl(run('1') as ReturnType<Router['createUrlTree']>)).toBe('/');

    const store = TestBed.inject(BookingStore);
    store.open(2);
    store.setSeats([seat(7, 12)]);
    expect(router.serializeUrl(run('1') as ReturnType<Router['createUrlTree']>)).toBe('/');

    store.setSeats([]);
    expect(router.serializeUrl(run('2') as ReturnType<Router['createUrlTree']>)).toBe('/');
  });
});

describe('bookingPaidGuard', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  const run = (): unknown =>
    TestBed.runInInjectionContext(() =>
      bookingPaidGuard({} as ActivatedRouteSnapshot, {} as never),
    );

  it('allows a paid booking', () => {
    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats([seat(7, 12)]);
    store.markPaid('anna@example.com');
    expect(run()).toBe(true);
  });

  it('redirects to the movie list for an unpaid or missing booking', () => {
    const router = TestBed.inject(Router);
    expect(router.serializeUrl(run() as ReturnType<Router['createUrlTree']>)).toBe('/');

    const store = TestBed.inject(BookingStore);
    store.open(1);
    store.setSeats([seat(7, 12)]);
    expect(router.serializeUrl(run() as ReturnType<Router['createUrlTree']>)).toBe('/');
  });
});
