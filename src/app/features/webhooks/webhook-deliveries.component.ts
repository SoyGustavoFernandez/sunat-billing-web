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
import { AdminWebhooksApi } from '../../core/api/admin-webhooks.api';
import { Page } from '../../core/api/models/page.model';
import { DeliveryQuery, WebhookDelivery } from '../../core/api/models/webhook.model';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { PagerComponent } from '../../shared/components/pager/pager.component';
import { LimaDateTimePipe } from '../../shared/format/lima-date-time.pipe';
import { RemoteData } from '../../shared/state/remote-data';
import { DELIVERY_STATUS_BADGES, DELIVERY_STATUS_LABELS } from './webhook-events';

/** Delivery attempts with the exact body sent, always rendered as plain text. */
@Component({
  selector: 'app-webhook-deliveries',
  imports: [LimaDateTimePipe, LoadStateComponent, PagerComponent],
  templateUrl: './webhook-deliveries.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WebhookDeliveriesComponent {
  private readonly api = inject(AdminWebhooksApi);

  readonly query = input.required<DeliveryQuery>();
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  protected readonly statusLabels = DELIVERY_STATUS_LABELS;
  protected readonly statusBadges = DELIVERY_STATUS_BADGES;
  protected readonly deliveries = new RemoteData<Page<WebhookDelivery>>();
  protected readonly expanded = signal<string | null>(null);
  private readonly attempt = signal(0);

  constructor() {
    effect(() => {
      const query = this.query();
      this.attempt();
      untracked(() => {
        this.deliveries.load(this.api.listDeliveries(query));
      });
    });
  }

  protected reload(): void {
    this.attempt.update((value) => value + 1);
  }

  protected toggle(id: string): void {
    this.expanded.update((current) => (current === id ? null : id));
  }

  protected format(payload: WebhookDelivery['payload']): string {
    return JSON.stringify(payload, null, 2);
  }
}
