import { Component, inject, Injectable } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar } from '@angular/material/snack-bar';

/** How long a toast stays visible. */
export const TOAST_DURATION_MS = 4000;

/** Content of a toast; the snack bar shows one toast at a time and a new one replaces the current one. */
@Component({
  selector: 'app-toast',
  template: '<span data-testid="toast">{{ message }}</span>',
})
export class ToastMessage {
  protected readonly message = inject<string>(MAT_SNACK_BAR_DATA);
}

@Injectable({ providedIn: 'root' })
export class Toast {
  private readonly snackBar = inject(MatSnackBar);

  show(message: string): void {
    this.snackBar.openFromComponent(ToastMessage, { data: message, duration: TOAST_DURATION_MS });
  }
}
