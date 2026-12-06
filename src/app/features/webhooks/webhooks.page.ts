import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-webhooks-page',
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      heading="Webhooks"
      summary="Destinos registrados y estado de las entregas."
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WebhooksPage {}
