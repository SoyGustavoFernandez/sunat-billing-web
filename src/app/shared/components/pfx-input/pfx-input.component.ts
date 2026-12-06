import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { PfxFileError, readPfxAsBase64 } from '../../forms/pfx-file';

let nextId = 0;

/** File picker that hands out the certificate as base64, an empty string when there is none. */
@Component({
  selector: 'app-pfx-input',
  template: `
    <div class="field">
      <label class="field__label" [for]="inputId">Certificado digital (.pfx o .p12)</label>
      <input
        class="input"
        type="file"
        accept=".pfx,.p12,application/x-pkcs12"
        [id]="inputId"
        [attr.aria-invalid]="!!(fileError() || error())"
        [attr.aria-describedby]="inputId + '-hint ' + inputId + '-error'"
        (change)="choose($event)"
      />
      <span class="field__hint" [id]="inputId + '-hint'">Máximo 64 KB.</span>
      <span class="field__error" [id]="inputId + '-error'" role="alert">
        {{ fileError() || error() }}
      </span>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PfxInputComponent {
  readonly error = input('');
  readonly content = output<string>();

  protected readonly inputId = `pfx-input-${String(++nextId)}`;
  protected readonly fileError = signal('');
  private selection = 0;

  protected async choose(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    const current = ++this.selection;
    this.fileError.set('');
    this.content.emit('');
    if (!file) {
      return;
    }

    try {
      const base64 = await readPfxAsBase64(file);
      // A slower read of an earlier choice must not replace the later one
      if (current === this.selection) {
        this.content.emit(base64);
      }
    } catch (error: unknown) {
      if (current === this.selection) {
        this.fileError.set(
          error instanceof PfxFileError ? error.message : 'No pude leer el archivo.',
        );
      }
    }
  }
}
