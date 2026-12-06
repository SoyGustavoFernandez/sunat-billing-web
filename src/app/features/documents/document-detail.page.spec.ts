import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { DocumentDetail, SubmissionLog } from '../../core/api/models/document.model';
import { DocumentDetailPage } from './document-detail.page';

const ID = '44444444-4444-4444-8444-444444444444';
const TENANT = '11111111-1111-4111-8111-111111111111';

function log(id: number, outcome: string): SubmissionLog {
  return {
    id,
    operation: id === 1 ? 'sendBill' : 'adminRetry',
    attemptNumber: id,
    startedAt: '2026-12-06T03:00:00Z',
    durationMs: 120,
    httpStatus: 200,
    outcome,
    sunatCode: null,
    message: null,
  };
}

// Every value the API writes in SubmissionLog.Outcome, plus one the portal does not know
const OUTCOMES = [
  ['Cdr', 'CDR recibido'],
  ['Ticket', 'Ticket recibido'],
  ['Processing', 'SUNAT sigue procesando'],
  ['Fault', 'SUNAT respondió con una falla'],
  ['Unreachable', 'Sin respuesta de SUNAT, resultado desconocido'],
  ['Requeued', 'Reencolado desde el portal'],
  ['SomethingNew', 'SomethingNew'],
] as const;

const DETAIL: DocumentDetail = {
  id: ID,
  tenantId: TENANT,
  externalId: 'venta-0001',
  documentType: '01',
  series: 'F001',
  number: 1,
  fullNumber: 'F001-00000001',
  issueDate: '2026-12-05',
  issueTime: '22:00:00',
  currency: 'PEN',
  status: 'Accepted',
  observed: false,
  issuer: {
    tenantId: TENANT,
    ruc: '20131312955',
    legalName: 'Empresa Uno SAC',
    tradeName: null,
    isActive: true,
    ubigeo: '150101',
    department: 'LIMA',
    province: 'LIMA',
    district: 'LIMA',
    urbanization: null,
    addressLine: 'Av. Siempre Viva 123',
  },
  branch: { name: null, address: null, addressTypeCode: '0000' },
  customer: { documentType: '6', documentNumber: '20100070970', name: 'Cliente SA', address: null },
  pricesIncludeIgv: true,
  igvRate: 0.18,
  lines: [],
  installments: [],
  note: null,
  totals: {
    taxableAmount: 100,
    exemptAmount: 0,
    unaffectedAmount: 0,
    freeAmount: 0,
    igvAmount: 18,
    totalAmount: 118,
  },
  digestValue: 'digest-not-real',
  qrContent: 'qr-not-real',
  sunat: null,
  errorCategory: null,
  error: null,
  warnings: [],
  attemptCount: 2,
  nextAttemptAt: null,
  hasUnknownOutcome: false,
  acceptedAt: null,
  submissionLogs: OUTCOMES.map(([outcome], index) => log(index + 1, outcome)),
  submissionLogsTotal: OUTCOMES.length,
  affectedDocument: null,
  relatedNotes: [],
  relatedNotesTotal: 0,
  voidBatches: [],
  voidBatchesTotal: 0,
  links: { self: '/x', xml: '/x/xml', cdr: null, pdf: '/x/pdf' },
  canRetry: false,
  createdAt: '2026-12-06T03:00:00Z',
  updatedAt: '2026-12-06T03:00:00Z',
};

describe('DocumentDetailPage', () => {
  let fixture: ComponentFixture<DocumentDetailPage>;
  let host: HTMLElement;
  let http: HttpTestingController;

  async function open(): Promise<void> {
    http = setupPortalTestBed({ session: '' }).http;
    fixture = TestBed.createComponent(DocumentDetailPage);
    fixture.componentRef.setInput('id', ID);
    host = fixture.nativeElement as HTMLElement;
    await settle();
    http.expectOne(`/api/v1/admin/documents/${ID}`).flush(DETAIL);
    await settle();
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  function terms(): string[] {
    return [...host.querySelectorAll('dt')].map((term) => term.textContent.trim());
  }

  it('render_Branch_LabelsTheEstablishmentCodeInSpanish', async () => {
    await open();

    expect(terms()).toContain('Código de establecimiento');
    expect(terms()).not.toContain('AddressTypeCode');
    expect(host.textContent).not.toContain('AddressTypeCode');
    expect(host.textContent).toContain('0000');
  });

  it('render_Page_ShowsNoTechnicalFieldNamesAsLabels', async () => {
    await open();

    for (const label of terms()) {
      expect(label).not.toMatch(/^[A-Z][a-z]+[A-Z]\w*$/);
    }
  });

  it.each(OUTCOMES)('render_Timeline_Outcome%s_IsShownAs %s', async (outcome, text) => {
    await open();

    const index = OUTCOMES.findIndex(([value]) => value === outcome);
    const entry = host.querySelectorAll('.timeline li')[index];

    expect(entry.textContent.replace(/\s+/g, ' ')).toContain(
      `Intento ${String(index + 1)} · ${text}`,
    );
  });

  it('render_Timeline_Operations_AreShownInSpanish', async () => {
    await open();

    const timeline = host.querySelector('.timeline')?.textContent ?? '';

    expect(timeline).toContain('Envío a SUNAT');
    expect(timeline).toContain('Reintento pedido desde el portal');
  });
});
