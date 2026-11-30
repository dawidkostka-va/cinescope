import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ToastMessage } from './toast-message';

/** How long a toast stays visible, in milliseconds. */
const TOAST_DURATION_MS = 4000;

/** Shows short messages as toasts. Opening a toast replaces the one currently shown. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snackBar = inject(MatSnackBar);

  show(message: string): void {
    this.snackBar.openFromComponent(ToastMessage, { data: message, duration: TOAST_DURATION_MS });
  }
}
