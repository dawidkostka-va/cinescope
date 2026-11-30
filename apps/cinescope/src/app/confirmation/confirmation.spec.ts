import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type { MockInstance } from 'vitest';
import { Confirmation } from './confirmation';

describe('Confirmation', () => {
  let fixture: ComponentFixture<Confirmation>;
  let navigate: MockInstance;

  async function setUp(stored: unknown): Promise<void> {
    sessionStorage.clear();
    sessionStorage.setItem('cinescope.booking', JSON.stringify(stored));
    await TestBed.configureTestingModule({
      imports: [Confirmation],
      providers: [provideRouter([])],
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(Confirmation);
    fixture.detectChanges();
  }

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const text = (testId: string): string | null =>
    el().querySelector(`[data-testid="${testId}"]`)?.textContent?.trim() ?? null;

  const paid = {
    screeningId: 1,
    seats: [{ row: 7, columnStart: 12, columnEnd: 12 }],
    paidEmail: 'anna@example.com',
  };

  it('shows the heading and the email the tickets are sent to', async () => {
    await setUp(paid);
    expect(text('confirmation-heading')).toBe('Payment successful');
    expect(text('confirmation-message')).toBe(
      'Your tickets will be sent shortly to anna@example.com',
    );
    expect(text('confirmation-continue-button')).toBe('Continue');
  });

  it('clears the booking and opens the movie list on Continue', async () => {
    await setUp(paid);
    el().querySelector<HTMLButtonElement>('[data-testid="confirmation-continue-button"]')?.click();
    expect(sessionStorage.getItem('cinescope.booking')).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/');
  });
});
