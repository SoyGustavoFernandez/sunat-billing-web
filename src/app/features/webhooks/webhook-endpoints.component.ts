import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminTenantsApi } from '../../core/api/admin-tenants.api';
import { AdminWebhooksApi } from '../../core/api/admin-webhooks.api';
import { Page } from '../../core/api/models/page.model';
import { Webhook, WebhookQuery } from '../../core/api/models/webhook.model';
import { NotificationService } from '../../core/notifications/notification.service';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { PagerComponent } from '../../shared/components/pager/pager.component';
import { LimaDateTimePipe } from '../../shared/format/lima-date-time.pipe';
import { ConfirmService } from '../../shared/services/confirm.service';
import { asApiError } from '../../shared/state/as-api-error';
import { RemoteData } from '../../shared/state/remote-data';

/** Registered endpoints, removed ones stay listed as inactive. */
@Component({
  selector: 'app-webhook-endpoints',
  imports: [RouterLink, LimaDateTimePipe, LoadStateComponent, PagerComponent],
  templateUrl: './webhook-endpoints.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WebhookEndpointsComponent {
  private readonly api = inject(AdminWebhooksApi);
  private readonly tenantsApi = inject(AdminTenantsApi);
  private readonly confirm = inject(ConfirmService);
  private readonly notifications = inject(NotificationService);

  readonly query = input.required<WebhookQuery>();
  // Bumped by the page after a new endpoint was created
  readonly version = input(0);
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  protected readonly webhooks = new RemoteData<Page<Webhook>>();
  protected readonly removing = signal<string | null>(null);
  private readonly attempt = signal(0);

  constructor() {
    effect(() => {
      const query = this.query();
      this.version();
      this.attempt();
      untracked(() => {
        this.webhooks.load(this.api.list(query));
      });
    });
  }

  protected reload(): void {
    this.attempt.update((value) => value + 1);
  }

  protected async remove(webhook: Webhook): Promise<void> {
    const accepted = await this.confirm.ask({
      title: '¿Eliminar el webhook?',
      message: `${webhook.url} dejará de recibir eventos de ${webhook.tenantLegalName}.`,
      confirmLabel: 'Eliminar webhook',
      danger: true,
    });
    if (!accepted || this.removing() !== null) {
      return;
    }

    this.removing.set(webhook.id);
    this.tenantsApi
      .deleteWebhook(webhook.tenantId, webhook.id)
      .pipe(
        finalize(() => {
          this.removing.set(null);
        }),
      )
      .subscribe({
        next: () => {
          this.notifications.success('Webhook eliminado.');
          this.reload();
        },
        error: (failure: unknown) => {
          const error = asApiError(failure);
          if (error.kind === 'client') {
            this.notifications.error(error.message);
            this.reload();
          }
        },
      });
  }
}
