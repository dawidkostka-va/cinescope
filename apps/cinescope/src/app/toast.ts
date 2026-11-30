import { Component, inject, Injectable } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar } from '@angular/material/snack-bar';

/** How long a toast stays visible, in milliseconds. */
const TOAST_DURATION_MS = 4000;

interface ToastData {
  message: string;
}

/** Content of a toast; the `toast` identifier sits on the message. */
@Component({
  selector: 'app-toast',
  template: `<span data-testid="toast">{{ data.message }}</span>`,
})
export class ToastMessage {
  readonly data = inject<ToastData>(MAT_SNACK_BAR_DATA);
}

/** Shows short messages as toasts. Material shows one snack bar at a time, so a new toast replaces the current one. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snackBar = inject(MatSnackBar);

  show(message: string): void {
    const data: ToastData = { message };
    this.snackBar.openFromComponent(ToastMessage, { data, duration: TOAST_DURATION_MS });
  }
}
