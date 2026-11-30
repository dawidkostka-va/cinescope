import { Component, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar } from '@angular/material/snack-bar';

/** How long a toast stays visible (section 3.2). */
const TOAST_DURATION_MS = 4000;

interface ToastData {
  message: string;
}

/** Content of a toast: the message text, marked with the `toast` identifier (section 9.6). */
@Component({
  selector: 'app-toast',
  template: `<span data-testid="toast">{{ message }}</span>`,
})
export class ToastMessage {
  private readonly data: ToastData = inject(MAT_SNACK_BAR_DATA);
  readonly message = this.data.message;
}

/** Shows a toast. Opening a new one replaces the current one (MatSnackBar dismisses it). */
export function showToast(snackBar: MatSnackBar, message: string): void {
  snackBar.openFromComponent(ToastMessage, { data: { message }, duration: TOAST_DURATION_MS });
}
