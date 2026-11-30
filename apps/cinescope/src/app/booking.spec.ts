import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, convertToParamMap, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { bookingGuard, BookingStore, confirmationGuard } from './booking';

const STORAGE_KEY = 'cinescope.booking';

describe('BookingStore', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('starts an empty booking for a screening when there is none', () => {
    const store = TestBed.inject(BookingStore);
    store.open(3);
    expect(store.booking()).toEqual({ screeningId: 3, seats: [] });
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual({
      screeningId: 3,
      seats: [],
    });
  });

  it('keeps the booking in progress when it belongs to the same screening', () => {
    const store = TestBed.inject(BookingStore);
    store.open(3);
    store.setSeats(['R1C9']);
    store.open(3);
    expect(store.booking()).toEqual({ screeningId: 3, seats: ['R1C9'] });
  });

  it('discards the booking of another screening', () => {
    const store = TestBed.inject(BookingStore);
    store.open(3);
    store.setSeats(['R1C9']);
    store.open(4);
    expect(store.booking()).toEqual({ screeningId: 4, seats: [] });
  });

  it('restores the booking saved in sessionStorage', () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ screeningId: 2, seats: ['R15C1', 'R15C2'] }));
    expect(TestBed.inject(BookingStore).booking()).toEqual({
      screeningId: 2,
      seats: ['R15C1', 'R15C2'],
    });
  });

  it('starts an empty booking for the screening when the booking in progress is paid', () => {
    const store = TestBed.inject(BookingStore);
    store.open(3);
    store.setSeats(['R1C9']);
    store.markPaid('anna@example.com');
    store.open(3);
    expect(store.booking()).toEqual({ screeningId: 3, seats: [] });
  });

  it('keeps the checkout values and the paid email in the saved booking', () => {
    const store = TestBed.inject(BookingStore);
    store.open(3);
    store.setSeats(['R1C9']);
    const checkout = {
      firstName: 'Anna',
      lastName: 'Kowalska',
      email: 'anna@example.com',
      confirmEmail: 'anna@example.com',
      phone: '',
      terms: true,
    };
    store.setCheckout(checkout);
    expect(store.booking()).toEqual({ screeningId: 3, seats: ['R1C9'], checkout });

    store.markPaid('anna@example.com');
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual({
      screeningId: 3,
      seats: ['R1C9'],
      checkout,
      paidEmail: 'anna@example.com',
    });
  });

  it('clear discards the booking and its saved copy', () => {
    const store = TestBed.inject(BookingStore);
    store.open(3);
    store.clear();
    expect(store.booking()).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('bookingGuard', () => {
  const guard = (id: string): true | UrlTree =>
    TestBed.runInInjectionContext(() =>
      bookingGuard(
        { paramMap: convertToParamMap({ id }) } as unknown as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
      ),
    ) as true | UrlTree;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('allows the route when the booking has seats for the screening in the URL', () => {
    TestBed.inject(BookingStore).open(3);
    TestBed.inject(BookingStore).setSeats(['R1C9']);
    expect(guard('3')).toBe(true);
  });

  it('redirects to the list without a booking', () => {
    expect(guard('3')).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(guard('3') as UrlTree)).toBe('/');
  });

  it('redirects to the list when the booking has no seats', () => {
    TestBed.inject(BookingStore).open(3);
    expect(TestBed.inject(Router).serializeUrl(guard('3') as UrlTree)).toBe('/');
  });

  it('redirects to the list when the booking belongs to another screening', () => {
    TestBed.inject(BookingStore).open(3);
    TestBed.inject(BookingStore).setSeats(['R1C9']);
    expect(TestBed.inject(Router).serializeUrl(guard('4') as UrlTree)).toBe('/');
  });

  it('redirects to the list when the booking is paid', () => {
    TestBed.inject(BookingStore).open(3);
    TestBed.inject(BookingStore).setSeats(['R1C9']);
    TestBed.inject(BookingStore).markPaid('anna@example.com');
    expect(TestBed.inject(Router).serializeUrl(guard('3') as UrlTree)).toBe('/');
  });
});

describe('confirmationGuard', () => {
  const guard = (): true | UrlTree =>
    TestBed.runInInjectionContext(() =>
      confirmationGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as true | UrlTree;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('allows the confirmation when the booking is paid', () => {
    const store = TestBed.inject(BookingStore);
    store.open(3);
    store.setSeats(['R1C9']);
    store.markPaid('anna@example.com');
    expect(guard()).toBe(true);
  });

  it('allows the confirmation after a reload when the paid booking is saved', () => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ screeningId: 3, seats: ['R1C9'], paidEmail: 'anna@example.com' }),
    );
    expect(guard()).toBe(true);
  });

  it('redirects to the list when the booking is unpaid', () => {
    TestBed.inject(BookingStore).open(3);
    TestBed.inject(BookingStore).setSeats(['R1C9']);
    expect(TestBed.inject(Router).serializeUrl(guard() as UrlTree)).toBe('/');
  });

  it('redirects to the list without a booking', () => {
    expect(TestBed.inject(Router).serializeUrl(guard() as UrlTree)).toBe('/');
  });
});
