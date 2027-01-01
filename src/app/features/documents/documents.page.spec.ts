import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { FilterMemory } from '../../shared/services/filter-memory.service';
import { DocumentsPage } from './documents.page';

@Component({ selector: 'app-detail-stub', template: '<h1>Detalle</h1>' })
class DetailStubComponent {}

const EMPTY_PAGE = { items: [], page: 1, pageSize: 20, total: 0 };

describe('DocumentsPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  function requests(): TestRequest[] {
    return http.match((request) => request.url === '/api/v1/admin/documents');
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  }

  async function open(url: string, remembered = false): Promise<void> {
    http = setupPortalTestBed({
      session: '',
      routes: [
        { path: 'documents', component: DocumentsPage },
        { path: 'documents/:id', component: DetailStubComponent },
      ],
    }).http;
    if (remembered) {
      TestBed.inject(FilterMemory).remember('documents.search', 'xyz');
      TestBed.inject(FilterMemory).remember('documents.customerDoc', '12345678');
    }

    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await settle();
  }

  function type(id: string, value: string): void {
    const input = harness.routeNativeElement?.querySelector<HTMLInputElement>(`#${id}`);
    if (!input) {
      throw new Error(`Missing field ${id}`);
    }

    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('init_FiltersInTheAddress_SendsThemToTheApi', async () => {
    await open('/documents?status=Error&series=f001&page=2');

    const request = requests()[0];

    expect(request.request.params.get('status')).toBe('Error');
    expect(request.request.params.get('series')).toBe('F001');
    expect(request.request.params.get('page')).toBe('2');
  });

  it('submit_CustomerData_SearchesWithoutPuttingItInTheAddress', async () => {
    await open('/documents');
    requests().forEach((request) => {
      request.flush(EMPTY_PAGE);
    });
    type('series', 'b001');
    type('customerDoc', '12345678');
    type('search', 'ACME');

    harness.routeNativeElement?.querySelector('form')?.dispatchEvent(new Event('submit'));
    await settle();

    const last = requests()
      .filter((request) => !request.cancelled)
      .at(-1);
    expect(last?.request.params.get('customerDoc')).toBe('12345678');
    expect(last?.request.params.get('search')).toBe('ACME');
    expect(last?.request.params.get('series')).toBe('B001');
    expect(TestBed.inject(Router).url).toBe('/documents?series=B001&page=1&pageSize=20');
  });

  it('init_LinkWithFilters_IgnoresTheRememberedSearch', async () => {
    await open('/documents?status=Error', true);

    const request = requests()[0];

    expect(request.request.params.get('status')).toBe('Error');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('customerDoc')).toBe(false);
    expect(harness.routeNativeElement?.querySelector<HTMLInputElement>('#search')?.value).toBe('');
  });

  it('init_PlainEntry_RestoresTheRememberedSearchAndShowsIt', async () => {
    await open('/documents', true);

    const request = requests()[0];

    expect(request.request.params.get('search')).toBe('xyz');
    expect(request.request.params.get('customerDoc')).toBe('12345678');
    expect(harness.routeNativeElement?.querySelector<HTMLInputElement>('#search')?.value).toBe(
      'xyz',
    );
  });

  // Searches, opens a result and returns the way Back does: through the address that was left
  async function searchAndOpenDetail(): Promise<string> {
    requests().forEach((request) => {
      request.flush(EMPTY_PAGE);
    });
    type('search', 'Cliente 5');
    harness.routeNativeElement?.querySelector('form')?.dispatchEvent(new Event('submit'));
    await settle();
    const leftUrl = TestBed.inject(Router).url;
    await harness.navigateByUrl('/documents/aaaaaaaa-0000-4000-8000-000000000001');
    await settle();
    return leftUrl;
  }

  function lastSearch(): string | null {
    const last = requests()
      .filter((request) => !request.cancelled)
      .at(-1);
    return last?.request.params.get('search') ?? null;
  }

  function shownSearch(): string | undefined {
    return harness.routeNativeElement?.querySelector<HTMLInputElement>('#search')?.value;
  }

  it('back_SearchWithoutFilters_ComesBackWithTheSearch', async () => {
    await open('/documents');
    const leftUrl = await searchAndOpenDetail();

    await harness.navigateByUrl(leftUrl);
    await settle();

    expect(leftUrl).toContain('pageSize=20');
    expect(lastSearch()).toBe('Cliente 5');
    expect(shownSearch()).toBe('Cliente 5');
  });

  it('back_SearchWithFilters_ComesBackWithTheSearchAndTheFilters', async () => {
    await open('/documents');
    type('series', 'f001');
    const leftUrl = await searchAndOpenDetail();

    await harness.navigateByUrl(leftUrl);
    await settle();

    expect(leftUrl).toContain('series=F001');
    expect(lastSearch()).toBe('Cliente 5');
    expect(shownSearch()).toBe('Cliente 5');
  });

  it('back_PlainLinkAfterTheSearch_AlsoKeepsTheSearch', async () => {
    await open('/documents');
    await searchAndOpenDetail();

    await harness.navigateByUrl('/documents');
    await settle();

    expect(lastSearch()).toBe('Cliente 5');
    expect(shownSearch()).toBe('Cliente 5');
  });

  it('init_KpiLinkAfterASearch_ForgetsTheSearchForGood', async () => {
    await open('/documents');
    const leftUrl = await searchAndOpenDetail();

    await harness.navigateByUrl('/documents?status=Error');
    await settle();
    const arrived = shownSearch();
    const arrivedSearch = lastSearch();
    await harness.navigateByUrl('/documents/aaaaaaaa-0000-4000-8000-000000000001');
    await harness.navigateByUrl(leftUrl);
    await settle();

    expect(arrived).toBe('');
    expect(arrivedSearch).toBeNull();
    expect(shownSearch()).toBe('');
    expect(lastSearch()).toBeNull();
  });

  it('back_AfterTheKpiLink_KeepsTheFiltersOfTheKpiWithoutSearch', async () => {
    await open('/documents');
    await searchAndOpenDetail();
    await harness.navigateByUrl('/documents?status=Error');
    await settle();
    await harness.navigateByUrl('/documents/aaaaaaaa-0000-4000-8000-000000000001');

    await harness.navigateByUrl('/documents?status=Error');
    await settle();

    const last = requests()
      .filter((request) => !request.cancelled)
      .at(-1);
    expect(last?.request.params.get('status')).toBe('Error');
    expect(last?.request.params.has('search')).toBe(false);
  });

  function button(text: string): HTMLButtonElement | undefined {
    return [...(harness.routeNativeElement?.querySelectorAll('button') ?? [])].find((candidate) =>
      candidate.textContent.trim().startsWith(text),
    );
  }

  it('statusTab_Pressed_FiltersAtOnceAndKeepsTheOtherFilters', async () => {
    await open('/documents?series=F001');

    button('Rechazados')?.click();
    await settle();

    expect(TestBed.inject(Router).url).toBe(
      '/documents?status=Rejected&series=F001&page=1&pageSize=20',
    );
    expect(button('Rechazados')?.getAttribute('aria-pressed')).toBe('true');
    expect(button('Todos')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('filterButtons_ActiveFilters_TellHowManyAreHidden', async () => {
    await open('/documents?fromDate=2027-01-01&status=Queued&series=F001');

    expect(button('Fechas')?.textContent).toContain('(1)');
    expect(button('Más filtros')?.textContent).toContain('(2)');
    expect(button('Limpiar')).toBeDefined();
  });

  it('load_RejectedDocument_ShowsTheCodeOfSunatAndTheSymbolOfTheCurrency', async () => {
    await open('/documents');
    const item = {
      id: 'aaaaaaaa-0000-4000-8000-000000000001',
      fullNumber: 'F001-1',
      documentType: '01',
      issueDate: '2027-01-01',
      currency: 'PEN',
      customerDocType: '6',
      status: 'Rejected',
      observed: false,
      sunatCode: '2335',
      errorCategory: null,
      igvAmount: 18,
      totalAmount: 118,
    };

    requests().forEach((request) => {
      request.flush({ ...EMPTY_PAGE, items: [item], total: 1 });
    });
    await settle();

    const row = harness.routeNativeElement?.querySelector('tbody tr')?.textContent;
    expect(row).toContain('Código 2335');
    expect(row).toContain('S/ 118.00');
  });

  it('load_NoResults_ShowsTheEmptyState', async () => {
    await open('/documents');

    requests().forEach((request) => {
      request.flush(EMPTY_PAGE);
    });
    await settle();

    expect(harness.routeNativeElement?.textContent).toContain('No encontré comprobantes');
  });
});
