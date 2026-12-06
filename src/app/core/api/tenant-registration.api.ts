import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiUrl } from './api-url.service';
import { RegisterTenantRequest, RegisteredTenant } from './models/tenant.model';

/** Tenant sign up, limited by the API to 5 requests per minute. */
@Injectable({ providedIn: 'root' })
export class TenantRegistrationApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(ApiUrl);

  register(request: RegisterTenantRequest): Observable<RegisteredTenant> {
    return this.http.post<RegisteredTenant>(this.url.of`/api/v1/tenants`, request);
  }
}
