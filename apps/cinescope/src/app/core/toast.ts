import { Component, Injectable, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar } from '@angular/material/snack-bar';

/** How long a toast stays visible (spec section 3.2). */
export const TOAST_DURATION_MS = 4000;

@Component({
  selector: 'app-toast',
  template: '<div data-testid="toast">{{ message }}</div>',
})
export class ToastComponent {
  readonly message = inject<string>(MAT_SNACK_BAR_DATA);
}

/**
 * Shows short messages as toasts. Opening a toast while another is visible replaces it
 * (MatSnackBar dismisses the current one first).
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snackBar = inject(MatSnackBar);

  show(message: string): void {
    this.snackBar.openFromComponent(ToastComponent, {
      data: message,
      duration: TOAST_DURATION_MS,
    });
  }
}
