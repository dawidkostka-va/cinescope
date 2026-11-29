import { ChangeDetectionStrategy, Component, Injectable, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar } from '@angular/material/snack-bar';

/** How long a toast stays visible. */
const TOAST_DURATION_MS = 4000;

/** Content of a toast; the message is passed as the snack bar data. */
@Component({
  selector: 'app-toast',
  template: '<div data-testid="toast">{{ message }}</div>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastMessage {
  readonly message = inject<string>(MAT_SNACK_BAR_DATA);
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snackBar = inject(MatSnackBar);

  /** Shows a toast. Only one toast is visible at a time: a new one replaces the current one. */
  show(message: string): void {
    this.snackBar.openFromComponent(ToastMessage, { data: message, duration: TOAST_DURATION_MS });
  }
}
