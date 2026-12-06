import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiUrl } from './api-url.service';
import { Overview } from './models/overview.model';
import { AdminSystemInfo } from './models/system.model';
import { toHttpParams } from './to-http-params';

@Injectable({ providedIn: 'root' })
export class AdminSystemApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(ApiUrl);

  getSystem(): Observable<AdminSystemInfo> {
    return this.http.get<AdminSystemInfo>(this.url.of`/api/v1/admin/system`);
  }

  getOverview(tenantId?: string): Observable<Overview> {
    return this.http.get<Overview>(this.url.of`/api/v1/admin/overview`, {
      params: toHttpParams({ tenantId }),
    });
  }
}
