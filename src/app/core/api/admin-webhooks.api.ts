import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiUrl } from './api-url.service';
import { Page } from './models/page.model';
import { DeliveryQuery, Webhook, WebhookDelivery, WebhookQuery } from './models/webhook.model';
import { toHttpParams } from './to-http-params';

/** Webhook monitoring, creation and removal live in AdminTenantsApi. */
@Injectable({ providedIn: 'root' })
export class AdminWebhooksApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(ApiUrl);

  list(query: WebhookQuery = {}): Observable<Page<Webhook>> {
    return this.http.get<Page<Webhook>>(this.url.of`/api/v1/admin/webhooks`, {
      params: toHttpParams(query),
    });
  }

  listDeliveries(query: DeliveryQuery = {}): Observable<Page<WebhookDelivery>> {
    return this.http.get<Page<WebhookDelivery>>(this.url.of`/api/v1/admin/webhooks/deliveries`, {
      params: toHttpParams(query),
    });
  }
}
