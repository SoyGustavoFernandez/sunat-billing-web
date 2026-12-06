import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { VoidStatus } from '../../../core/api/models/void.model';
import { VOID_STATUS_BADGES, VOID_STATUS_LABELS } from '../../labels/void-labels';

@Component({
  selector: 'app-void-status',
  template: '<span class="badge" [class]="badge()">{{ label() }}</span>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VoidStatusComponent {
  readonly status = input.required<VoidStatus>();

  protected readonly badge = computed(() => VOID_STATUS_BADGES[this.status()]);
  protected readonly label = computed(() => VOID_STATUS_LABELS[this.status()]);
}
