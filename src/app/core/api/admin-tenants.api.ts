import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiUrl } from './api-url.service';
import { Page } from './models/page.model';
import {
  CertificateSummary,
  CertificateUpload,
  ConsultationUrl,
  RotatedApiKey,
  SolCredentials,
  TenantDetail,
  TenantListItem,
  TenantQuery,
} from './models/tenant.model';
import { CreateWebhookRequest, CreatedWebhook } from './models/webhook.model';
import { toHttpParams } from './to-http-params';

/** Tenant administration, no write here is ever retried automatically. */
@Injectable({ providedIn: 'root' })
export class AdminTenantsApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(ApiUrl);

  list(query: TenantQuery = {}): Observable<Page<TenantListItem>> {
    return this.http.get<Page<TenantListItem>>(this.url.of`/api/v1/admin/tenants`, {
      params: toHttpParams(query),
    });
  }

  get(tenantId: string): Observable<TenantDetail> {
    return this.http.get<TenantDetail>(this.url.of`/api/v1/admin/tenants/${tenantId}`);
  }

  replaceCertificate(tenantId: string, upload: CertificateUpload): Observable<CertificateSummary> {
    return this.http.put<CertificateSummary>(
      this.url.of`/api/v1/admin/tenants/${tenantId}/certificate`,
      upload,
    );
  }

  replaceCredentials(tenantId: string, credentials: SolCredentials): Observable<void> {
    return this.http.put<void>(
      this.url.of`/api/v1/admin/tenants/${tenantId}/credentials`,
      credentials,
    );
  }

  setConsultationUrl(tenantId: string, consultationUrl: string): Observable<ConsultationUrl> {
    return this.http.put<ConsultationUrl>(
      this.url.of`/api/v1/admin/tenants/${tenantId}/consultation-url`,
      { consultationUrl },
    );
  }

  deleteConsultationUrl(tenantId: string): Observable<void> {
    return this.http.delete<void>(this.url.of`/api/v1/admin/tenants/${tenantId}/consultation-url`);
  }

  /** Ask for confirmation first: rotating twice expires the key that was just shown. */
  rotateApiKey(tenantId: string): Observable<RotatedApiKey> {
    return this.http.post<RotatedApiKey>(
      this.url.of`/api/v1/admin/tenants/${tenantId}/api-keys/rotate`,
      null,
    );
  }

  createWebhook(tenantId: string, request: CreateWebhookRequest): Observable<CreatedWebhook> {
    return this.http.post<CreatedWebhook>(
      this.url.of`/api/v1/admin/tenants/${tenantId}/webhooks`,
      request,
    );
  }

  deleteWebhook(tenantId: string, webhookId: string): Observable<void> {
    return this.http.delete<void>(
      this.url.of`/api/v1/admin/tenants/${tenantId}/webhooks/${webhookId}`,
    );
  }
}
