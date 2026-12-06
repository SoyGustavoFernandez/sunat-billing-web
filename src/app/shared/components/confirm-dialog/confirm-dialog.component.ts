import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ConfirmService } from '../../services/confirm.service';
import { DialogComponent } from '../dialog/dialog.component';

@Component({
  selector: 'app-confirm-dialog',
  imports: [DialogComponent],
  template: `
    <app-dialog
      [open]="confirm.pending() !== null"
      [heading]="confirm.pending()?.title ?? ''"
      (dismissed)="confirm.answer(false)"
    >
      @if (confirm.pending(); as question) {
        <p>{{ question.message }}</p>
        <div class="dialog__actions">
          <button type="button" class="btn" (click)="confirm.answer(false)">
            {{ question.cancelLabel ?? 'Cancelar' }}
          </button>
          <button
            type="button"
            class="btn"
            [class.btn--danger]="question.danger"
            [class.btn--primary]="!question.danger"
            (click)="confirm.answer(true)"
          >
            {{ question.confirmLabel }}
          </button>
        </div>
      }
    </app-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialogComponent {
  protected readonly confirm = inject(ConfirmService);
}
