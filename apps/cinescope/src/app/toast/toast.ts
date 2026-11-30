import { Component, Injectable, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar } from '@angular/material/snack-bar';

const TOAST_DURATION_MS = 4000;

/** Content of a toast; the snack bar opens a new toast in place of the current one. */
@Component({
  selector: 'app-toast',
  template: `<span data-testid="toast">{{ message }}</span>`,
})
export class ToastContent {
  readonly message = inject<string>(MAT_SNACK_BAR_DATA);
}

/** Shows short messages as toasts; each stays visible for 4 seconds. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snackBar = inject(MatSnackBar);

  show(message: string): void {
    this.snackBar.openFromComponent(ToastContent, { data: message, duration: TOAST_DURATION_MS });
  }
}
