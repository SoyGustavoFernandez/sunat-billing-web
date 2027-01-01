import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { APP_NAME } from './app-name';

/** Provisional mark and name of the product: a new logo only replaces this drawing and favicon.svg. */
@Component({
  selector: 'app-brand',
  template: `
    <svg viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <path class="brand__paper" d="M5 2h18v24l-3-2.4-3 2.4-3-2.4-3 2.4-3-2.4L5 26z" />
      <path class="brand__lines" d="M9.5 8.5h9M9.5 13h9M9.5 17.5h5" />
    </svg>
    <span class="brand__name">{{ name }}</span>
  `,
  styleUrl: './brand.component.scss',
  host: { '[class.brand--mark]': 'markOnly()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandComponent {
  // For the collapsed sidebar, the name stays readable for screen readers
  readonly markOnly = input(false);

  protected readonly name = APP_NAME;
}
