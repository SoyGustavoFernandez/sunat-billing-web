import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiUrl } from './api-url.service';
import { Page } from './models/page.model';
import { VoidBatch, VoidFilters } from './models/void.model';
import { toHttpParams } from './to-http-params';

/** Read only: voids are created by the tenants through their own routes. */
@Injectable({ providedIn: 'root' })
export class AdminVoidsApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(ApiUrl);

  list(filters: VoidFilters = {}): Observable<Page<VoidBatch>> {
    return this.http.get<Page<VoidBatch>>(this.url.of`/api/v1/admin/voids`, {
      params: toHttpParams(filters),
    });
  }
}
