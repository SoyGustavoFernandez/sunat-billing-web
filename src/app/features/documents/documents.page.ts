import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-documents-page',
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      heading="Comprobantes"
      summary="Búsqueda, detalle, descargas y reintentos de comprobantes."
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentsPage {}
