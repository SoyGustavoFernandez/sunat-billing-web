import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { FAKE_KEY, setupPortalTestBed } from '../../../testing/portal-testbed';
import { AdminSystemApi } from './admin-system.api';
import { AdminTenantsApi } from './admin-tenants.api';
import { AdminVoidsApi } from './admin-voids.api';
import { AdminWebhooksApi } from './admin-webhooks.api';
import { TenantRegistrationApi } from './tenant-registration.api';

const API = 'http://localhost:5080';
const TENANT = '01a2473f-43ba-7b0e-bf69-3a7fd98a7814';
const TENANT_URL = `${API}/api/v1/admin/tenants/${TENANT}`;

describe('admin API clients', () => {
  function setup() {
    return setupPortalTestBed({ session: API });
  }

  it('getSystemAndOverview_CallTheAdminRoutes', () => {
    const { http } = setup();
    const api = TestBed.inject(AdminSystemApi);

    api.getSystem().subscribe();
    api.getOverview().subscribe();
    api.getOverview(TENANT).subscribe();

    http.expectOne(`${API}/api/v1/admin/system`).flush({});
    http.expectOne(`${API}/api/v1/admin/overview`).flush({});
    const filtered = http.expectOne(`${API}/api/v1/admin/overview?tenantId=${TENANT}`);
    expect(filtered.request.headers.get('X-Platform-Key')).toBe(FAKE_KEY);
    filtered.flush({});
    http.verify();
  });

  it('listTenants_EmptyFilters_AreOmittedAndValuesEncoded', () => {
    const { http } = setup();

    TestBed.inject(AdminTenantsApi).list({ search: 'a+b&c', page: 2 }).subscribe();
    TestBed.inject(AdminTenantsApi).list({ search: '' }).subscribe();

    http.expectOne(`${API}/api/v1/admin/tenants?search=a%2Bb%26c&page=2`).flush({});
    http.expectOne(`${API}/api/v1/admin/tenants`).flush({});
    http.verify();
  });

  it('tenantOperations_UseTheDocumentedVerbsAndBodies', () => {
    const { http } = setup();
    const api = TestBed.inject(AdminTenantsApi);
    const upload = { pfxBase64: 'AAAA', password: 'fake-pfx-value-not-real' };
    const credentials = { user: 'USUARIO', password: 'fake-sol-value-not-real' };
    const webhook = { url: 'https://example.com/hook', events: ['document.accepted' as const] };

    const calls = [
      { call: api.get(TENANT), method: 'GET', url: TENANT_URL, body: null },
      {
        call: api.replaceCertificate(TENANT, upload),
        method: 'PUT',
        url: `${TENANT_URL}/certificate`,
        body: upload,
      },
      {
        call: api.replaceCredentials(TENANT, credentials),
        method: 'PUT',
        url: `${TENANT_URL}/credentials`,
        body: credentials,
      },
      {
        call: api.setConsultationUrl(TENANT, 'https://example.com/consulta'),
        method: 'PUT',
        url: `${TENANT_URL}/consultation-url`,
        body: { consultationUrl: 'https://example.com/consulta' },
      },
      {
        call: api.deleteConsultationUrl(TENANT),
        method: 'DELETE',
        url: `${TENANT_URL}/consultation-url`,
        body: null,
      },
      {
        call: api.rotateApiKey(TENANT),
        method: 'POST',
        url: `${TENANT_URL}/api-keys/rotate`,
        body: null,
      },
      {
        call: api.createWebhook(TENANT, webhook),
        method: 'POST',
        url: `${TENANT_URL}/webhooks`,
        body: webhook,
      },
      {
        call: api.deleteWebhook(TENANT, 'hook-1'),
        method: 'DELETE',
        url: `${TENANT_URL}/webhooks/hook-1`,
        body: null,
      },
    ];

    for (const { call, method, url, body } of calls) {
      (call as ReturnType<typeof api.get>).subscribe();
      const request = http.expectOne(url);
      expect(request.request.method).toBe(method);
      expect(request.request.body).toEqual(body);
      expect(request.request.headers.get('X-Platform-Key')).toBe(FAKE_KEY);
      request.flush(null);
    }

    http.verify();
  });

  it('pathParameters_AreEncoded', () => {
    const { http } = setup();

    TestBed.inject(AdminTenantsApi).get('../x?y').subscribe();

    http.expectOne(`${API}/api/v1/admin/tenants/..%2Fx%3Fy`).flush({});
  });

  it('register_PostsToTheTenantRouteWithThePlatformKey', async () => {
    const { http } = setup();
    const request = {
      ruc: '20000000001',
      legalName: 'EMPRESA FICTICIA S.A.C.',
      address: {
        ubigeo: '150101',
        department: 'LIMA',
        province: 'LIMA',
        district: 'LIMA',
        addressLine: 'AV. DE PRUEBA 123',
      },
      sol: { user: 'USUARIO', password: 'fake-sol-value-not-real' },
      certificate: { pfxBase64: 'AAAA', password: 'fake-pfx-value-not-real' },
    };

    const result = firstValueFrom(TestBed.inject(TenantRegistrationApi).register(request));
    const call = http.expectOne(`${API}/api/v1/tenants`);
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(request);
    expect(call.request.headers.get('X-Platform-Key')).toBe(FAKE_KEY);
    call.flush({ tenantId: TENANT }, { status: 201, statusText: 'Created' });

    await expect(result).resolves.toEqual({ tenantId: TENANT });
  });

  it('voidsAndWebhooks_SendTheirFilters', () => {
    const { http } = setup();

    TestBed.inject(AdminVoidsApi).list({ kind: 'RA', status: 'AwaitingTicket' }).subscribe();
    TestBed.inject(AdminWebhooksApi).list({ tenantId: TENANT }).subscribe();
    TestBed.inject(AdminWebhooksApi)
      .listDeliveries({ endpointId: 'hook-1', status: 'Failed', pageSize: 50 })
      .subscribe();

    http.expectOne(`${API}/api/v1/admin/voids?kind=RA&status=AwaitingTicket`).flush({});
    http.expectOne(`${API}/api/v1/admin/webhooks?tenantId=${TENANT}`).flush({});
    http
      .expectOne(
        `${API}/api/v1/admin/webhooks/deliveries?endpointId=hook-1&status=Failed&pageSize=50`,
      )
      .flush({});
    http.verify();
  });
});
