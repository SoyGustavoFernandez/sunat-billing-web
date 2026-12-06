import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { SandboxDraft } from './sandbox-draft';
import { SandboxIssuer } from './sandbox-issuer.service';

const TENANT = '44444444-4444-4444-4444-444444444444';
const INVOICES = `/api/v1/admin/tenants/${TENANT}/documents/invoices`;
const DRAFT: SandboxDraft = {
  tenantId: TENANT,
  kind: '03',
  series: 'BQA1',
  issueDate: '2026-01-15',
  pricesIncludeIgv: true,
  customerType: '',
  customerNumber: '',
  customerName: '',
  affectedType: '01',
  affectedSeries: '',
  affectedNumber: '',
  reasonCode: '01',
  reason: '',
  lines: [{ description: 'Producto', quantity: '2', unitPrice: '5.50' }],
};

describe('SandboxIssuer', () => {
  let issuer: SandboxIssuer;
  let http: HttpTestingController;

  beforeEach(() => {
    http = setupPortalTestBed({ session: '' }).http;
    issuer = TestBed.inject(SandboxIssuer);
  });

  function sentId(request: TestRequest): unknown {
    return (request.request.body as { externalId: unknown }).externalId;
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
  }

  it('send_Receipt_UsesTheQaSeriesAndAGeneratedExternalId', () => {
    issuer.send(DRAFT);

    const request = http.expectOne(INVOICES);

    expect(issuer.externalId()).toMatch(/^qa-[0-9a-f-]{36}$/);
    expect(request.request.body).toMatchObject({
      externalId: issuer.externalId(),
      documentType: '03',
      series: 'BQA1',
      customer: null,
      lines: [{ description: 'Producto', quantity: 2, unitPrice: 5.5 }],
    });
  });

  it('send_WhileSending_DoesNotIssueTwice', () => {
    issuer.send(DRAFT);
    issuer.send(DRAFT);
    issuer.renew();

    const request = http.expectOne(INVOICES);

    expect(sentId(request)).toBe(issuer.externalId());
  });

  it('send_RetryAfterAFailure_RepeatsTheSameExternalId', async () => {
    issuer.send(DRAFT);
    const first = http.expectOne(INVOICES);
    first.error(new ProgressEvent('error'));
    await settle();
    expect(issuer.error()?.kind).toBe('network');

    issuer.send(DRAFT);
    const second = http.expectOne(INVOICES);

    expect(sentId(second)).toBe(sentId(first));
    expect(second.request.body).toEqual(first.request.body);
  });

  it('send_AfterSuccess_WaitsForAnExplicitRenewal', async () => {
    issuer.send(DRAFT);
    const first = http.expectOne(INVOICES);
    first.flush({ id: 'x' }, { status: 200, statusText: 'OK' });
    await settle();
    expect(issuer.result()?.outcome).toBe('replayed');

    issuer.send(DRAFT);
    http.expectNone(INVOICES);
    issuer.renew();
    issuer.send(DRAFT);

    expect(sentId(http.expectOne(INVOICES))).not.toBe(sentId(first));
  });

  it('send_CreditNote_ReferencesTheAffectedDocument', () => {
    issuer.send({
      ...DRAFT,
      kind: '07',
      series: 'FQA1',
      affectedSeries: 'fqa1',
      affectedNumber: '7',
      reason: 'Anulación',
    });

    const request = http.expectOne(`/api/v1/admin/tenants/${TENANT}/documents/credit-notes`);

    expect(request.request.body).toMatchObject({
      affectedDocument: { documentType: '01', series: 'FQA1', number: 7 },
      reasonCode: '01',
    });
    expect(request.request.body).not.toHaveProperty('documentType');
  });
});
