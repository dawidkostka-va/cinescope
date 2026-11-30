import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { readBooking, writeBooking } from '../booking/booking';
import { ConfirmationComponent } from './confirmation.component';

function query(fixture: ComponentFixture<unknown>, testId: string): HTMLElement | null {
  return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-testid="${testId}"]`);
}

describe('ConfirmationComponent', () => {
  let fixture: ComponentFixture<ConfirmationComponent>;
  let router: Router;

  beforeEach(async () => {
    sessionStorage.clear();
    writeBooking({
      screeningId: 1,
      items: [{ kind: 'seat', row: 7, column: 12 }],
      paidEmail: 'anna@example.com',
    });
    await TestBed.configureTestingModule({
      imports: [ConfirmationComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(ConfirmationComponent);
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  it('shows the heading and the message with the paid email', () => {
    expect(query(fixture, 'confirmation-heading')?.textContent?.trim()).toBe('Payment successful');
    expect(query(fixture, 'confirmation-message')?.textContent?.trim()).toBe(
      'Your tickets will be sent shortly to anna@example.com',
    );
    expect(query(fixture, 'confirmation-continue-button')?.textContent?.trim()).toBe('Continue');
  });

  it('clears the booking and returns to the movie list on Continue', () => {
    query(fixture, 'confirmation-continue-button')?.click();
    expect(readBooking()).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });
});
