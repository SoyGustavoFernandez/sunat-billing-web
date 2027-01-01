import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DocumentStatus } from '../../../core/api/models/document.model';
import { DOCUMENT_STATUS_BADGES, DOCUMENT_STATUS_LABELS } from '../../labels/document-labels';

@Component({
  selector: 'app-document-status',
  template: '<span class="badge" [class]="badge()">{{ label() }}</span>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentStatusComponent {
  readonly status = input.required<DocumentStatus>();
  readonly observed = input(false);

  protected readonly badge = computed(() =>
    this.observed() ? 'badge--warning' : DOCUMENT_STATUS_BADGES[this.status()],
  );
  protected readonly label = computed(() => {
    const label = DOCUMENT_STATUS_LABELS[this.status()];
    if (!this.observed()) {
      return label;
    }

    // Only an accepted document is usually observed, its remarks matter more than the acceptance
    return this.status() === 'Accepted' ? 'Con observaciones' : `${label} con observaciones`;
  });
}
