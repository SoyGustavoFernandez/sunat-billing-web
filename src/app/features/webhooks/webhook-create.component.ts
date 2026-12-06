import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminTenantsApi } from '../../core/api/admin-tenants.api';
import { CreatedWebhook, WebhookEvent } from '../../core/api/models/webhook.model';
import { DialogComponent } from '../../shared/components/dialog/dialog.component';
import { OneTimeSecretComponent } from '../../shared/components/one-time-secret/one-time-secret.component';
import { TenantSelectComponent } from '../../shared/components/tenant-select/tenant-select.component';
import { applyServerErrors } from '../../shared/forms/apply-server-errors';
import { controlError } from '../../shared/forms/control-error';
import { notBlank, webUrl } from '../../shared/forms/text-validators';
import { ConfirmService } from '../../shared/services/confirm.service';
import { asApiError } from '../../shared/state/as-api-error';
import { WEBHOOK_EVENTS } from './webhook-events';

const CODE_FIELDS = {
  'Webhook.Url.NotAllowed': 'url',
  'Webhook.Url.Duplicated': 'url',
};

/** Dialog that registers an endpoint and shows its signing secret once. */
@Component({
  selector: 'app-webhook-create',
  imports: [ReactiveFormsModule, DialogComponent, OneTimeSecretComponent, TenantSelectComponent],
  templateUrl: './webhook-create.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WebhookCreateComponent {
  private readonly api = inject(AdminTenantsApi);
  private readonly confirm = inject(ConfirmService);

  readonly open = input.required<boolean>();
  readonly initialTenantId = input('');
  readonly created = output();
  readonly closed = output();

  protected readonly events = WEBHOOK_EVENTS;
  protected readonly form = inject(NonNullableFormBuilder).group({
    url: ['', [notBlank, webUrl(['https:'], 500)]],
  });
  protected readonly chosenTenant = signal<string | null>(null);
  protected readonly selected = signal<readonly WebhookEvent[]>([]);
  protected readonly busy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly eventsError = signal('');
  // The signing secret lives here only while it is on screen
  protected readonly result = signal<CreatedWebhook | null>(null);
  private copied = false;

  /** True when closing or leaving would not lose anything. */
  canClose(): boolean | Promise<boolean> {
    if (this.busy()) {
      return this.confirm.ask({
        title: '¿Salir con el alta en curso?',
        message: 'Si sales ahora no verás el secreto del webhook.',
        confirmLabel: 'Salir igualmente',
        cancelLabel: 'Quedarme',
        danger: true,
      });
    }

    if (this.result() === null || this.copied) {
      return true;
    }

    return this.confirm.ask({
      title: '¿Cerrar sin copiar el secreto?',
      message: 'No se vuelve a mostrar. Sin él, el destino no puede comprobar las firmas.',
      confirmLabel: 'Cerrar sin copiar',
      cancelLabel: 'Quedarme',
      danger: true,
    });
  }

  protected tenantId(): string {
    return this.chosenTenant() ?? this.initialTenantId();
  }

  protected error(path: string): string {
    return controlError(this.form.get(path), this.submitted());
  }

  protected toggleEvent(event: WebhookEvent): void {
    this.eventsError.set('');
    this.selected.update((current) =>
      current.includes(event) ? current.filter((item) => item !== event) : [...current, event],
    );
  }

  protected markCopied(): void {
    this.copied = true;
  }

  protected hideSecret(): void {
    this.copied = true;
    this.reset();
  }

  protected async dismiss(): Promise<void> {
    // While busy the dialog stays, the secret of the answer would be lost
    if (!this.busy() && (await this.canClose())) {
      this.reset();
    }
  }

  protected submit(): void {
    this.submitted.set(true);
    this.errorMessage.set('');
    this.eventsError.set(this.selected().length === 0 ? 'Elige al menos un evento.' : '');
    const tenantId = this.tenantId();
    if (tenantId === '') {
      this.errorMessage.set('Elige la empresa del webhook.');
      return;
    }

    if (this.busy() || this.form.invalid || this.selected().length === 0) {
      return;
    }

    this.busy.set(true);
    this.api
      .createWebhook(tenantId, { url: this.form.getRawValue().url, events: this.selected() })
      .pipe(
        finalize(() => {
          this.busy.set(false);
        }),
      )
      .subscribe({
        next: (webhook) => {
          this.copied = false;
          this.result.set(webhook);
          this.created.emit();
        },
        error: (failure: unknown) => {
          const error = asApiError(failure);
          this.errorMessage.set(error.message);
          this.eventsError.set('events' in error.fieldErrors ? 'Elige al menos un evento.' : '');
          applyServerErrors(this.form, error, CODE_FIELDS);
        },
      });
  }

  private reset(): void {
    this.result.set(null);
    this.form.reset();
    this.selected.set([]);
    this.chosenTenant.set(null);
    this.submitted.set(false);
    this.errorMessage.set('');
    this.eventsError.set('');
    this.closed.emit();
  }
}
