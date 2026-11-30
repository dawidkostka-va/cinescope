import { Component, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar } from '@angular/material/snack-bar';

/** How long a toast stays visible (section 3.2). */
export const TOAST_DURATION_MS = 4000;

/** The toast content; `MatSnackBar` replaces the open toast when a new one is shown. */
@Component({
  selector: 'app-toast',
  template: `<span data-testid="toast">{{ message }}</span>`,
})
export class Toast {
  readonly message = inject<string>(MAT_SNACK_BAR_DATA);
}

export function showToast(snackBar: MatSnackBar, message: string): void {
  snackBar.openFromComponent(Toast, { data: message, duration: TOAST_DURATION_MS });
}
