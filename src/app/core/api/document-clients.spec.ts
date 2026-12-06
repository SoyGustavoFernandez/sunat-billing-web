import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { captureError } from '../../../testing/capture-error';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { NotificationService } from '../notifications/notification.service';
import { AdminDocumentsApi } from './admin-documents.api';
import { AdminSandboxApi } from './admin-sandbox.api';
import { fileNameFrom } from './file-download';
import { HealthApi } from './health.api';
import { SandboxCreditNoteRequest, SandboxInvoiceRequest } from './models/sandbox.model';

const DOCUMENTS = '/api/v1/admin/documents';

describe('AdminDocumentsApi', () => {
  function setup() {
    const context = setupPortalTestBed({ session: '' });
    return { ...context, api: TestBed.inject(AdminDocumentsApi) };
  }

  it('list_Filters_BecomeQueryParameters', () => {
    const { api, http } = setup();

    api
      .list({ documentType: '01', status: 'Observed', number: 3, fromDate: '2026-12-01' })
      .subscribe();

    http
      .expectOne(`${DOCUMENTS}?documentType=01&status=Observed&number=3&fromDate=2026-12-01`)
      .flush({});
    http.verify();
  });

  it('getAndRetry_CallTheDocumentRoutes', () => {
    const { api, http } = setup();

    api.get('doc-1').subscribe();
    api.retry('doc-1').subscribe();

    expect(http.expectOne(`${DOCUMENTS}/doc-1`).request.method).toBe('GET');
    const retry = http.expectOne(`${DOCUMENTS}/doc-1/retry`);
    expect(retry.request.method).toBe('POST');
    expect(retry.request.body).toBeNull();
  });

  it('downloadPdf_ReturnsTheBlobAndTheServerFileName', async () => {
    const { api, http } = setup();

    const result = firstValueFrom(api.downloadPdf('doc-1', 'ticket80'));
    const request = http.expectOne(`${DOCUMENTS}/doc-1/pdf?format=ticket80`);
    expect(request.request.responseType).toBe('blob');
    expect(request.request.headers.has('X-Platform-Key')).toBe(true);
    request.flush(new Blob(['%PDF']), {
      headers: { 'Content-Disposition': 'attachment; filename=F001-1.pdf' },
    });

    const file = await result;
    expect(file.fileName).toBe('F001-1.pdf');
    expect(file.blob.size).toBe(4);
  });

  it('downloadXmlAndCdr_WithoutContentDisposition_UseFallbackNames', async () => {
    const { api, http } = setup();

    const xml = firstValueFrom(api.downloadXml('doc-1'));
    const cdr = firstValueFrom(api.downloadCdr('doc-1'));
    http.expectOne(`${DOCUMENTS}/doc-1/xml`).flush(new Blob(['<x/>']));
    http.expectOne(`${DOCUMENTS}/doc-1/cdr`).flush(new Blob(['PK']));

    expect((await xml).fileName).toBe('doc-1.xml');
    expect((await cdr).fileName).toBe('doc-1.zip');
  });

  it.each([
    ['attachment; filename="F001-1.xml"', 'F001-1.xml'],
    ["attachment; filename=a.zip; filename*=UTF-8''R-a%C3%B1o.zip", 'R-año.zip'],
    ['attachment; filename="../../evil.exe"', '.._.._evil.exe'],
    ['attachment', null],
    [null, null],
  ])('fileNameFrom_Header_IsParsedAndSanitized %s', (header, expected) => {
    expect(fileNameFrom(header)).toBe(expected);
  });
});

describe('AdminSandboxApi', () => {
  const invoice: SandboxInvoiceRequest = {
    externalId: 'qa-0001',
    documentType: '01',
    series: 'F001',
    issueDate: '2026-12-05',
    pricesIncludeIgv: true,
    lines: [{ description: 'PRODUCTO FICTICIO', quantity: 1, unitPrice: 10 }],
  };
  const note: SandboxCreditNoteRequest = {
    externalId: 'qa-nc-0001',
    series: 'F001',
    issueDate: '2026-12-05',
    affectedDocument: { documentType: '01', series: 'F001', number: 1 },
    reasonCode: '01',
    reason: 'ANULACION DE PRUEBA',
  };

  it.each([
    [200, 'replayed'],
    [201, 'issued'],
    [202, 'queued'],
  ])('issueInvoice_Status%i_ReportsOutcome %s', async (status, outcome) => {
    const { http } = setupPortalTestBed({ session: '' });

    const result = firstValueFrom(TestBed.inject(AdminSandboxApi).issueInvoice('t1', invoice));
    const request = http.expectOne('/api/v1/admin/tenants/t1/documents/invoices');
    expect(request.request.body).toEqual(invoice);
    request.flush({ id: 'doc-1' }, { status, statusText: 'OK' });

    await expect(result).resolves.toEqual({ outcome, document: { id: 'doc-1' } });
  });

  it('issueCreditNote_PostsToItsRoute', () => {
    const { http } = setupPortalTestBed({ session: '' });

    TestBed.inject(AdminSandboxApi).issueCreditNote('t1', note).subscribe();

    const request = http.expectOne('/api/v1/admin/tenants/t1/documents/credit-notes');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(note);
  });
});

describe('HealthApi', () => {
  it('ready_Healthy_ReturnsTheReportWithoutSendingTheKey', async () => {
    const { http } = setupPortalTestBed({ session: '' });

    const result = firstValueFrom(TestBed.inject(HealthApi).ready());
    const request = http.expectOne('/health');
    expect(request.request.headers.has('X-Platform-Key')).toBe(false);
    request.flush({ status: 'Healthy' });

    await expect(result).resolves.toEqual({ status: 'Healthy' });
  });

  it('live_ServiceUnavailable_IsReportedAsUnhealthyWithoutNotification', async () => {
    const { http } = setupPortalTestBed({ session: '' });

    const result = firstValueFrom(TestBed.inject(HealthApi).live());
    http
      .expectOne('/health/live')
      .flush({ status: 'Unhealthy' }, { status: 503, statusText: 'Service Unavailable' });

    await expect(result).resolves.toEqual({ status: 'Unhealthy' });
    expect(TestBed.inject(NotificationService).notifications()).toEqual([]);
  });

  it('ready_SomethingElseAnswers_Fails', async () => {
    const { http } = setupPortalTestBed({ session: '' });

    const failure = captureError(TestBed.inject(HealthApi).ready());
    http.expectOne('/health').flush({});

    expect((await failure).code).toBe('Portal.Response.Invalid');
  });
});
