import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Temporary content of a screen that is not built yet. */
@Component({
  selector: 'app-page-placeholder',
  template: `
    <header class="page-header">
      <h1 class="page-header__title">{{ heading() }}</h1>
    </header>
    <section class="card">
      <p class="text-muted">{{ summary() }}</p>
      <p class="text-muted">Esta pantalla todavía no está disponible.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagePlaceholderComponent {
  readonly heading = input.required<string>();
  readonly summary = input.required<string>();
}
