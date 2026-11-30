import { Component, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA } from '@angular/material/snack-bar';

/** Content of a toast: its message text. */
@Component({
  selector: 'app-toast-message',
  template: `<span data-testid="toast">{{ message }}</span>`,
})
export class ToastMessage {
  protected readonly message = inject<string>(MAT_SNACK_BAR_DATA);
}
