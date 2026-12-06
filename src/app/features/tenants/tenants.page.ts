import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-tenants-page',
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      heading="Empresas"
      summary="Alta y administración de las empresas emisoras."
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantsPage {}
