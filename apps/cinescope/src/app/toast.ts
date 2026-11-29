import { Component, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA } from '@angular/material/snack-bar';

/** Data passed to `MatSnackBar.openFromComponent` for a toast. */
export interface ToastData {
  message: string;
}

/** How long a toast stays visible. */
export const TOAST_DURATION_MS = 4000;

/** Content of a toast; shown by `MatSnackBar`, which replaces any toast already visible. */
@Component({
  selector: 'app-toast',
  template: `<div class="mat-mdc-snack-bar-label" data-testid="toast">{{ data.message }}</div>`,
})
export class ToastMessage {
  protected readonly data = inject<ToastData>(MAT_SNACK_BAR_DATA);
}
