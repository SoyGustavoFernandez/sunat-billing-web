import { HttpClient, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiError } from '../errors/api-error';
import { ApiUrl } from './api-url.service';
import {
  IssuedDocument,
  SandboxCreditNoteRequest,
  SandboxInvoiceRequest,
  SandboxOutcome,
  SandboxResult,
} from './models/sandbox.model';

const OUTCOMES: Readonly<Record<number, SandboxOutcome>> = {
  200: 'replayed',
  201: 'issued',
  202: 'queued',
};

/** Test issuing on behalf of a tenant, only while the API reports sandboxEnabled. */
@Injectable({ providedIn: 'root' })
export class AdminSandboxApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(ApiUrl);

  issueInvoice(tenantId: string, request: SandboxInvoiceRequest): Observable<SandboxResult> {
    return this.issue(this.url.of`/api/v1/admin/tenants/${tenantId}/documents/invoices`, request);
  }

  issueCreditNote(tenantId: string, request: SandboxCreditNoteRequest): Observable<SandboxResult> {
    return this.issue(
      this.url.of`/api/v1/admin/tenants/${tenantId}/documents/credit-notes`,
      request,
    );
  }

  private issue(url: string, body: object): Observable<SandboxResult> {
    return this.http
      .post<IssuedDocument>(url, body, { observe: 'response' })
      .pipe(map((response) => this.toResult(response)));
  }

  private toResult(response: HttpResponse<IssuedDocument>): SandboxResult {
    if (response.body === null) {
      throw new ApiError({ status: response.status, code: 'Portal.Response.Invalid' });
    }

    return { outcome: OUTCOMES[response.status] ?? 'issued', document: response.body };
  }
}
