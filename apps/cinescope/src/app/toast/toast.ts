import { Component, inject, Injectable } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar } from '@angular/material/snack-bar';

/** How long a toast stays visible. */
const TOAST_DURATION_MS = 4000;

/** The toast content: shows its message. */
@Component({
  selector: 'app-toast',
  template: `<span data-testid="toast">{{ message }}</span>`,
})
export class ToastComponent {
  readonly message = inject<string>(MAT_SNACK_BAR_DATA);
}

/** Shows short messages. A new toast replaces the one on screen. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snackBar = inject(MatSnackBar);

  show(message: string): void {
    this.snackBar.openFromComponent(ToastComponent, { data: message, duration: TOAST_DURATION_MS });
  }
}
