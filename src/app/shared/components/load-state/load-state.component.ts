import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { ApiError } from '../../../core/errors/api-error';
import { describeCode } from '../../../core/errors/error-messages';

/** Loading, error and empty messages of a view, the retry waits for Retry-After. */
@Component({
  selector: 'app-load-state',
  template: `
    <div role="status" aria-live="polite">
      @if (loading()) {
        <p class="state">Cargando…</p>
      } @else if (empty() && !error()) {
        <p class="state">{{ emptyText() }}</p>
      }
    </div>
    @if (error(); as failure) {
      <div class="alert alert--critical state__error" role="alert">
        <div>
          <span>{{ failure.message }}</span>
          @for (message of details(); track message) {
            <span class="state__detail">{{ message }}</span>
          }
          @if (failure.traceId) {
            <span class="state__detail">Referencia: {{ failure.traceId }}</span>
          }
        </div>
        @if (retryable()) {
          <button type="button" class="btn btn--sm" [disabled]="wait() > 0" (click)="retry.emit()">
            Reintentar
          </button>
        }
      </div>
      @if (wait() > 0) {
        <p class="text-muted">Podrás reintentar en {{ wait() }} s.</p>
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadStateComponent {
  readonly loading = input(false);
  readonly error = input<ApiError | null>(null);
  readonly empty = input(false);
  readonly emptyText = input('No hay datos para mostrar.');
  readonly retryable = input(true);
  readonly retry = output();

  protected readonly wait = signal(0);
  protected readonly details = computed(() => [
    ...new Set(
      Object.values(this.error()?.fieldErrors ?? {})
        .flat()
        .map(describeCode),
    ),
  ]);

  constructor() {
    effect((onCleanup) => {
      const seconds = this.error()?.retryAfterSeconds ?? 0;
      this.wait.set(seconds);
      if (seconds <= 0) {
        return;
      }

      const until = Date.now() + seconds * 1000;
      const timer = setInterval(() => {
        const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
        this.wait.set(left);
        if (left === 0) {
          clearInterval(timer);
        }
      }, 1000);
      onCleanup(() => {
        clearInterval(timer);
      });
    });
  }
}
