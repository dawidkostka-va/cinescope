import { Component, inject, Injectable } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar } from '@angular/material/snack-bar';

/** How long a toast stays visible (spec 3.2). */
const TOAST_DURATION_MS = 4000;

/** The content of a toast: the message text, marked with the `toast` identifier (spec 9.6). */
@Component({
  selector: 'app-toast-message',
  template: '<span data-testid="toast">{{ message }}</span>',
})
export class ToastMessage {
  readonly message = inject<{ message: string }>(MAT_SNACK_BAR_DATA).message;
}

/**
 * Shows short messages as toasts. Material's snack bar replaces the visible toast when a new
 * one is opened, so only one toast is visible at a time.
 */
@Injectable({ providedIn: 'root' })
export class Toast {
  private readonly snackBar = inject(MatSnackBar);

  show(message: string): void {
    this.snackBar.openFromComponent(ToastMessage, {
      data: { message },
      duration: TOAST_DURATION_MS,
    });
  }
}
