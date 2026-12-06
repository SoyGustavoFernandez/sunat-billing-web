import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-health-page',
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder heading="Salud" summary="Estado de la API y entorno de SUNAT." />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HealthPage {}
