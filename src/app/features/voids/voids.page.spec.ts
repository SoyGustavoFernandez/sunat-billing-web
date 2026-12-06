import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { VoidBatch } from '../../core/api/models/void.model';
import { VoidsPage } from './voids.page';

const LIST_URL = '/api/v1/admin/voids';
const TENANT = '11111111-1111-4111-8111-111111111111';
const DOCUMENT = '55555555-5555-4555-8555-555555555555';

const BATCH: VoidBatch = {
  id: '66666666-6666-4666-8666-666666666666',
  tenantId: TENANT,
  tenantRuc: '20131312955',
  tenantLegalName: 'Empresa Uno SAC',
  externalId: 'baja-1',
  kind: 'RA',
  identifier: 'RA-20261205-001',
  issueDate: '2026-12-05',
  referenceDate: '2026-12-04',
  status: 'Accepted',
  ticket: '202600001',
  sunatCode: '0',
  sunatDescription: 'La Comunicacion de baja ha sido aceptada',
  sunatNotes: [],
  errorCategory: null,
  createdAt: '2026-12-06T03:00:00Z',
  updatedAt: '2026-12-06T03:00:00Z',
  items: [
    {
      lineNumber: 1,
      documentId: DOCUMENT,
      documentType: '01',
      series: 'F001',
      number: 7,
      fullNumber: 'F001-00000007',
      documentStatus: 'Voided',
      reason: 'Error en el monto',
    },
  ],
};

const PAGE = { items: [BATCH], page: 1, pageSize: 20, total: 1 };
const EMPTY_PAGE = { items: [], page: 1, pageSize: 20, total: 0 };

describe('VoidsPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  }

  function lists(): TestRequest[] {
    return http.match((request) => request.url === LIST_URL);
  }

  // The company picker asks for its own list on every visit
  function answerPicker(): void {
    http
      .match((request) => request.url === '/api/v1/admin/tenants')
      .forEach((request) => {
        request.flush(EMPTY_PAGE);
      });
  }

  async function open(url: string, answer: object = PAGE): Promise<void> {
    http = setupPortalTestBed({
      session: '',
      routes: [{ path: 'voids', component: VoidsPage }],
    }).http;
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await settle();
    const first = lists()[0];
    first.flush(answer);
    answerPicker();
    await settle();
  }

  function page(): HTMLElement {
    if (!harness.routeNativeElement) {
      throw new Error('Page not rendered');
    }

    return harness.routeNativeElement;
  }

  function expandButton(): HTMLButtonElement {
    const found = page().querySelector<HTMLButtonElement>(
      'button[aria-label="Documentos del lote RA-20261205-001"]',
    );
    if (!found) {
      throw new Error('Missing expand button');
    }

    return found;
  }

  function choose(id: string, value: string): void {
    const select = page().querySelector<HTMLSelectElement>(`#${id}`);
    if (!select) {
      throw new Error(`Missing select ${id}`);
    }

    select.value = value;
    select.dispatchEvent(new Event('change'));
  }

  it('init_FiltersInTheAddress_SendsThemToTheApiAndIgnoresMalformedOnes', async () => {
    http = setupPortalTestBed({
      session: '',
      routes: [{ path: 'voids', component: VoidsPage }],
    }).http;
    harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(`/voids?tenantId=${TENANT}&kind=RC&status=Nope&page=3`);
    await settle();

    const request = lists()[0];
    expect(request.request.params.get('tenantId')).toBe(TENANT);
    expect(request.request.params.get('kind')).toBe('RC');
    expect(request.request.params.get('page')).toBe('3');
    expect(request.request.params.get('status')).toBeNull();
  });

  it('render_Batch_ShowsIdentifierStatusTicketAndLimaTime', async () => {
    await open('/voids');

    const text = page().textContent;
    expect(text).toContain('RA-20261205-001');
    expect(text).toContain('Comunicación de baja');
    expect(text).toContain('Aceptado');
    expect(text).toContain('202600001');
    expect(text).toContain('05/12/2026 22:00:00');
    expect(page().querySelector('h1')?.textContent).toBe('Bajas y resúmenes');
  });

  it('toggle_BatchExpanded_ListsItsDocumentsWithLinksAndReasons', async () => {
    await open('/voids');
    expect(page().querySelector('td ul')).toBeNull();

    expandButton().click();
    await settle();

    const link = page().querySelector<HTMLAnchorElement>(`td ul a`);
    expect(link?.textContent).toBe('F001-00000007');
    expect(link?.getAttribute('href')).toBe(`/documents/${DOCUMENT}`);
    expect(page().querySelector('td ul')?.textContent).toContain('Error en el monto');
    expect(expandButton().textContent.trim()).toBe('Ocultar (1)');
    expect(expandButton().getAttribute('aria-expanded')).toBe('true');
  });

  it('toggle_ExpandedBatchPressedAgain_HidesItsDocuments', async () => {
    await open('/voids');
    expandButton().click();
    await settle();

    expandButton().click();
    await settle();

    expect(page().querySelector('td ul')).toBeNull();
    expect(expandButton().textContent.trim()).toBe('Ver (1)');
  });

  it('filter_KindChosen_PutsItInTheAddressAndAsksAgainFromPageOne', async () => {
    await open('/voids?page=4');

    choose('voidKind', 'RC');
    await settle();

    expect(TestBed.inject(Router).url).toContain('kind=RC');
    expect(TestBed.inject(Router).url).toContain('page=1');
    const last = lists()
      .filter((request) => !request.cancelled)
      .at(-1);
    expect(last?.request.params.get('kind')).toBe('RC');
    expect(last?.request.params.get('page')).toBe('1');
  });

  it('filter_StatusCleared_DropsItFromTheAddress', async () => {
    await open('/voids?status=Error');

    choose('voidStatus', '');
    await settle();

    expect(TestBed.inject(Router).url).not.toContain('status');
  });

  it('render_NoBatches_ShowsTheEmptyMessage', async () => {
    await open('/voids?kind=RC', EMPTY_PAGE);

    expect(page().textContent).toContain('No hay lotes con esos filtros.');
    expect(page().querySelectorAll('tbody tr')).toHaveLength(0);
  });

  it('load_ServerFailure_ShowsTheErrorAndRetryAsksAgain', async () => {
    http = setupPortalTestBed({
      session: '',
      routes: [{ path: 'voids', component: VoidsPage }],
    }).http;
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/voids');
    await settle();
    lists()[0].flush('', { status: 500, statusText: 'Server Error' });
    answerPicker();
    await settle();
    expect(page().querySelector('[role="alert"]')).not.toBeNull();

    [...page().querySelectorAll('button')]
      .find((button) => button.textContent.trim() === 'Reintentar')
      ?.click();
    await settle();

    expect(lists().filter((request) => !request.cancelled)).toHaveLength(1);
  });

  it('reload_ActualizarPressed_AsksTheApiAgain', async () => {
    await open('/voids');

    [...page().querySelectorAll('button')]
      .find((button) => button.textContent.trim() === 'Actualizar')
      ?.click();
    await settle();

    expect(lists()).toHaveLength(1);
  });
});
