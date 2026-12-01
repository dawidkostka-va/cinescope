import { Component, Injectable, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';

/** How long a toast stays on screen, in milliseconds. */
export const TOAST_DURATION_MS = 4000;

/** Content of a toast, rendered inside Material's snack bar. */
@Component({
  selector: 'app-toast',
  template: `<span data-testid="toast">{{ message }}</span>`,
})
export class ToastMessage {
  protected readonly message: string = inject(MAT_SNACK_BAR_DATA);
}

/**
 * Shows short messages, one at a time. A new message replaces the visible one: the current toast
 * is dismissed and the new one opens once it has gone.
 */
@Injectable({ providedIn: 'root' })
export class Toast {
  private readonly snackBar = inject(MatSnackBar);

  private visible: MatSnackBarRef<ToastMessage> | null = null;
  private pending: string | null = null;

  show(message: string): void {
    this.pending = message;
    if (this.visible) {
      this.visible.dismiss();
    } else {
      this.open();
    }
  }

  private open(): void {
    const message = this.pending;
    if (message === null) {
      return;
    }
    this.pending = null;

    const ref = this.snackBar.openFromComponent(ToastMessage, { data: message, duration: TOAST_DURATION_MS });
    this.visible = ref;
    ref.afterDismissed().subscribe(() => {
      if (this.visible === ref) {
        this.visible = null;
      }
      this.open();
    });
  }
}
