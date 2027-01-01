import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { APP_NAME } from './app-name';

/** Symbol and name of the product: a new logo only replaces this drawing and favicon.svg. */
@Component({
  selector: 'app-brand',
  template: `
    <svg viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      <g class="brand__outline">
        <path
          d="M47 24h112l42 42v104q0 13-13 13H47q-13 0-13-13V37q0-13 13-13ZM159 25v41h41M67 116h75M67 138h54M67 160h42"
        />
      </g>
      <g class="brand__solid">
        <rect x="66" y="57" width="15" height="15" rx="2" />
        <rect x="88" y="57" width="15" height="15" rx="2" />
        <rect x="66" y="79" width="15" height="15" rx="2" />
        <rect x="88" y="79" width="15" height="15" rx="2" />
        <rect x="110" y="57" width="8" height="8" rx="1" />
        <rect x="110" y="86" width="8" height="8" rx="1" />
        <circle cx="183" cy="184" r="47" />
      </g>
      <path class="brand__check" d="m160 184 16 16 32-35" />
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
