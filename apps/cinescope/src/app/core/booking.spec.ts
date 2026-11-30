import { TestBed } from '@angular/core/testing';
import { Booking, BookingService, isInProgress, seatMapBooking } from './booking';

describe('booking rules', () => {
  const inProgress: Booking = { screeningId: 1, seats: ['R7C12'] };

  it('treats an unpaid booking for the same screening as in progress', () => {
    expect(isInProgress(inProgress, 1)).toBe(true);
  });

  it('does not treat a booking for another screening, a paid booking or none as in progress', () => {
    expect(isInProgress(inProgress, 2)).toBe(false);
    expect(isInProgress({ ...inProgress, paidEmail: 'anna@example.com' }, 1)).toBe(false);
    expect(isInProgress(null, 1)).toBe(false);
  });

  it('resumes the booking in progress for the screening', () => {
    expect(seatMapBooking(inProgress, 1)).toBe(inProgress);
  });

  it('starts an empty booking otherwise', () => {
    expect(seatMapBooking(inProgress, 2)).toEqual({ screeningId: 2, seats: [] });
    expect(seatMapBooking(null, 1)).toEqual({ screeningId: 1, seats: [] });
  });
});

describe('BookingService', () => {
  let service: BookingService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(BookingService);
    service.clear();
  });

  afterEach(() => service.clear());

  it('keeps the booking in sessionStorage', () => {
    service.save({ screeningId: 1, seats: ['R7C12', 'R15C1', 'R15C2'] });
    expect(service.current()).toEqual({ screeningId: 1, seats: ['R7C12', 'R15C1', 'R15C2'] });
    expect(JSON.parse(sessionStorage.getItem('cinescope.booking') ?? 'null')).toEqual(
      service.current(),
    );
  });

  it('updates only the given fields of the stored booking', () => {
    service.save({ screeningId: 1, seats: ['R7C12'] });
    service.update({ seats: [] });
    expect(service.current()).toEqual({ screeningId: 1, seats: [] });
  });

  it('clears the booking', () => {
    service.save({ screeningId: 1, seats: ['R7C12'] });
    service.clear();
    expect(service.current()).toBeNull();
  });

  it('ignores stored data that is not a booking', () => {
    sessionStorage.setItem('cinescope.booking', '{not json');
    expect(service.current()).toBeNull();
    sessionStorage.setItem('cinescope.booking', '{"seats":"R1C1"}');
    expect(service.current()).toBeNull();
  });
});
