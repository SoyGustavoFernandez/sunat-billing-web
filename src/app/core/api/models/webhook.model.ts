import { PageQuery } from './page.model';

export type WebhookEvent =
  | 'document.accepted'
  | 'document.rejected'
  | 'document.error'
  | 'document.needs_review'
  | 'document.voided'
  | 'void.rejected';

export type DeliveryStatus = 'Pending' | 'Delivered' | 'Failed';

export interface WebhookQuery extends PageQuery {
  readonly tenantId?: string;
}

export interface DeliveryQuery extends PageQuery {
  readonly tenantId?: string;
  readonly endpointId?: string;
  readonly status?: DeliveryStatus;
}

/** The signing secret is never read back. */
export interface Webhook {
  readonly id: string;
  readonly tenantId: string;
  readonly tenantRuc: string;
  readonly tenantLegalName: string;
  readonly url: string;
  readonly events: readonly WebhookEvent[];
  readonly isActive: boolean;
  readonly createdAt: string;
}

export interface WebhookDelivery {
  readonly id: string;
  readonly tenantId: string;
  readonly tenantRuc: string;
  readonly endpointId: string;
  readonly url: string;
  readonly eventType: WebhookEvent;
  readonly status: DeliveryStatus;
  readonly lastHttpStatus: number | null;
  readonly attemptCount: number;
  readonly lastError: string | null;
  // Exact body sent to the endpoint, its data depends on the event
  readonly payload: Readonly<Record<string, unknown>>;
  readonly createdAt: string;
  readonly nextAttemptAt: string | null;
  readonly deliveredAt: string | null;
}

export interface CreateWebhookRequest {
  readonly url: string;
  readonly events: readonly WebhookEvent[];
}

/** secret is returned only once: show it and forget it. */
export interface CreatedWebhook {
  readonly id: string;
  readonly url: string;
  readonly events: readonly WebhookEvent[];
  readonly secret: string;
  readonly createdAt: string;
}
