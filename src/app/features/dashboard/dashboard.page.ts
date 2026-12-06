import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-dashboard-page',
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      heading="Panel"
      summary="Resumen de emisión, estados y alertas de certificados."
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {}
