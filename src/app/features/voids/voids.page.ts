import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-voids-page',
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      heading="Bajas y resúmenes"
      summary="Seguimiento de comunicaciones de baja y resúmenes diarios."
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VoidsPage {}
