import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-sandbox-page',
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      heading="Emisor de pruebas"
      summary="Emisión de comprobantes de prueba, solo en SUNAT Beta."
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SandboxPage {}
