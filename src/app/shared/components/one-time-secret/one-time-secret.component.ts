import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ClipboardWriter } from '../../services/clipboard-writer.service';

/** Shows a value the API returns only once, it lives only in memory and is never stored. */
@Component({
  selector: 'app-one-time-secret',
  host: { '(window:beforeunload)': 'warnOnUnload($event)' },
  template: `
    <section class="secret" aria-labelledby="secret-heading">
      <h2 class="secret__title" id="secret-heading">{{ heading() }}</h2>
      <p class="alert alert--critical" role="alert">
        Cópialo ahora: no se vuelve a mostrar y el portal no lo guarda. {{ warning() }}
      </p>
      <label class="field">
        <span class="field__label">{{ label() }}</span>
        <input
          #box
          class="input mono"
          type="text"
          readonly
          autocomplete="off"
          [value]="value()"
          (focus)="box.select()"
        />
      </label>
      <div class="cluster">
        <button #copyButton type="button" class="btn btn--primary" (click)="copy(box)">
          Copiar
        </button>
        <button type="button" class="btn" (click)="done.emit()">Ya lo guardé, ocultar</button>
      </div>
      <p role="status" aria-live="polite">{{ feedback() }}</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OneTimeSecretComponent {
  private readonly clipboard = inject(ClipboardWriter);

  readonly heading = input.required<string>();
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly warning = input('');
  readonly copied = output();
  readonly done = output();

  protected readonly feedback = signal('');
  private readonly copyButton = viewChild.required<ElementRef<HTMLButtonElement>>('copyButton');
  private wasCopied = false;

  constructor() {
    // The form that led here is gone, keyboard users continue at the action that matters
    afterNextRender(() => {
      this.copyButton().nativeElement.focus();
    });
  }

  protected async copy(box: HTMLInputElement): Promise<void> {
    if (await this.clipboard.write(this.value())) {
      this.wasCopied = true;
      this.feedback.set('Copiado al portapapeles.');
      this.copied.emit();
      return;
    }

    box.focus();
    box.select();
    this.feedback.set('No pude copiarlo solo: está seleccionado, cópialo con Ctrl+C.');
  }

  protected warnOnUnload(event: Event): void {
    if (!this.wasCopied) {
      event.preventDefault();
    }
  }
}
