import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { FilterMemory } from '../../shared/services/filter-memory.service';
import { TenantsPage } from './tenants.page';

@Component({ selector: 'app-detail-stub', template: '<h1>Detalle</h1>' })
class DetailStubComponent {}

const EMPTY_PAGE = { items: [], page: 1, pageSize: 20, total: 0 };
const DETAIL_URL = '/tenants/aaaaaaaa-0000-4000-8000-000000000001';

describe('TenantsPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  function requests(): TestRequest[] {
    return http.match((request) => request.url === '/api/v1/admin/tenants');
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  }

  async function open(url: string, remembered = true): Promise<void> {
    http = setupPortalTestBed({
      session: '',
      routes: [
        { path: 'tenants', component: TenantsPage },
        { path: 'tenants/:id', component: DetailStubComponent },
      ],
    }).http;
    if (remembered) {
      TestBed.inject(FilterMemory).remember('tenants.search', 'xyz');
    }

    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await settle();
  }

  function field(): HTMLInputElement | null | undefined {
    return harness.routeNativeElement?.querySelector<HTMLInputElement>('input[type=search]');
  }

  function lastSearch(): string | null {
    const last = requests()
      .filter((request) => !request.cancelled)
      .at(-1);
    return last?.request.params.get('search') ?? null;
  }

  it('init_PlainEntry_RestoresTheRememberedSearchAndShowsIt', async () => {
    await open('/tenants');

    expect(requests()[0].request.params.get('search')).toBe('xyz');
    expect(field()?.value).toBe('xyz');
  });

  it('init_PagingLink_KeepsThePageAndTheRememberedSearch', async () => {
    await open('/tenants?page=2');

    const request = requests()[0];

    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('search')).toBe('xyz');
  });

  it('back_SearchThenDetail_ComesBackWithTheSearch', async () => {
    await open('/tenants', false);
    requests().forEach((request) => {
      request.flush(EMPTY_PAGE);
    });
    const input = field();
    if (!input) {
      throw new Error('Missing search field');
    }

    input.value = 'Empresa 5';
    input.dispatchEvent(new Event('input'));
    harness.routeNativeElement?.querySelector('form')?.dispatchEvent(new Event('submit'));
    await settle();
    const leftUrl = TestBed.inject(Router).url;
    await harness.navigateByUrl(DETAIL_URL);
    await settle();

    await harness.navigateByUrl(leftUrl);
    await settle();

    expect(leftUrl).toContain('pageSize=20');
    expect(lastSearch()).toBe('Empresa 5');
    expect(field()?.value).toBe('Empresa 5');
  });
});
