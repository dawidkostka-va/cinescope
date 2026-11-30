import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, convertToParamMap, provideRouter, Router, UrlTree } from '@angular/router';
import { bookingInProgressGuard, bookingPaidGuard, BookingStore } from './booking';

function snapshotFor(id: string): ActivatedRouteSnapshot {
  return { paramMap: convertToParamMap({ id }) } as ActivatedRouteSnapshot;
}

describe('BookingStore', () => {
  let store: BookingStore;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    store = TestBed.inject(BookingStore);
  });

  it('reads back what was written and forgets it when cleared', () => {
    expect(store.read()).toBeNull();

    store.write({ screeningId: 3, seats: ['R7C12', 'R15C1', 'R15C2'] });
    expect(store.read()).toEqual({ screeningId: 3, seats: ['R7C12', 'R15C1', 'R15C2'] });

    store.clear();
    expect(store.read()).toBeNull();
  });

  it('ignores stored values that are not a booking', () => {
    sessionStorage.setItem('cinescope.booking', 'not json');
    expect(store.read()).toBeNull();

    sessionStorage.setItem('cinescope.booking', JSON.stringify({ screeningId: '3', seats: [] }));
    expect(store.read()).toBeNull();

    sessionStorage.setItem(
      'cinescope.booking',
      JSON.stringify({ screeningId: 3, seats: [], checkout: { firstName: 'Anna' } }),
    );
    expect(store.read()).toBeNull();
  });

  it('changes some fields of the booking and keeps the others', () => {
    store.update({ seats: ['R1C10'] });
    expect(store.read()).toBeNull();

    store.write({ screeningId: 3, seats: [] });
    const checkout = {
      firstName: 'Anna',
      lastName: 'Kowalska',
      email: 'anna@example.com',
      confirmEmail: 'anna@example.com',
      phone: '',
      terms: true,
    };
    store.update({ checkout });
    store.update({ seats: ['R1C10'] });

    expect(store.read()).toEqual({ screeningId: 3, seats: ['R1C10'], checkout });
  });
});

describe('bookingInProgressGuard', () => {
  let store: BookingStore;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    store = TestBed.inject(BookingStore);
    router = TestBed.inject(Router);
  });

  function allows(id: string): boolean {
    const result = TestBed.runInInjectionContext(() => bookingInProgressGuard(snapshotFor(id), {} as never));
    return result === true;
  }

  it('redirects to the movie list without a booking', () => {
    expect(allows('3')).toBe(false);
    const result = TestBed.runInInjectionContext(() => bookingInProgressGuard(snapshotFor('3'), {} as never));
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
  });

  it('allows a booking with seats for the screening in the URL', () => {
    store.write({ screeningId: 3, seats: ['R7C12'] });
    expect(allows('3')).toBe(true);
  });

  it('redirects when the booking is for another screening or has no seats', () => {
    store.write({ screeningId: 4, seats: ['R7C12'] });
    expect(allows('3')).toBe(false);

    store.write({ screeningId: 3, seats: [] });
    expect(allows('3')).toBe(false);
  });

  it('redirects once the booking is paid', () => {
    store.write({ screeningId: 3, seats: ['R7C12'], paidEmail: 'anna@example.com' });
    expect(allows('3')).toBe(false);
  });
});

describe('bookingPaidGuard', () => {
  let store: BookingStore;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    store = TestBed.inject(BookingStore);
    router = TestBed.inject(Router);
  });

  function allows(): boolean {
    return TestBed.runInInjectionContext(() => bookingPaidGuard({} as never, [] as never)) === true;
  }

  it('redirects to the movie list without a booking', () => {
    expect(allows()).toBe(false);
    const result = TestBed.runInInjectionContext(() => bookingPaidGuard({} as never, [] as never));
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
  });

  it('redirects while the booking is still in progress', () => {
    store.write({ screeningId: 3, seats: ['R7C12'] });
    expect(allows()).toBe(false);
  });

  it('allows a paid booking', () => {
    store.write({ screeningId: 3, seats: ['R7C12'], paidEmail: 'anna@example.com' });
    expect(allows()).toBe(true);
  });
});
