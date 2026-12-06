import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CertificateFacts, certificateState } from '../../labels/certificate-state';

@Component({
  selector: 'app-certificate-badge',
  template: '<span class="badge" [class]="state().badge">{{ state().label }}</span>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CertificateBadgeComponent {
  readonly facts = input.required<CertificateFacts>();

  protected readonly state = computed(() => certificateState(this.facts()));
}
