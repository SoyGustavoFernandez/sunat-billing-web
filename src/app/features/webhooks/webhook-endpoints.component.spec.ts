import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { Webhook } from '../../core/api/models/webhook.model';
import { NotificationService } from '../../core/notifications/notification.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { WebhookEndpointsComponent } from './webhook-endpoints.component';

const LIST_URL = '/api/v1/admin/webhooks';
const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTIVE = '22222222-2222-4222-8222-222222222222';
const REMOVED = '33333333-3333-4333-8333-333333333333';

function webhook(id: string, isActive: boolean): Webhook {
  return {
    id,
    tenantId: TENANT,
    tenantRuc: '20131312955',
    tenantLegalName: 'Empresa Uno SAC',
    url: `https://destino.example.com/${isActive ? 'activo' : 'baja'}`,
    events: ['document.accepted', 'document.rejected'],
    isActive,
    createdAt: '2026-12-06T03:00:00Z',
  };
}

const PAGE = {
  items: [webhook(ACTIVE, true), webhook(REMOVED, false)],
  page: 1,
  pageSize: 20,
  total: 2,
};

describe('WebhookEndpointsComponent', () => {
  let fixture: ComponentFixture<WebhookEndpointsComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;
  let confirm: ConfirmService;

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function open(): Promise<void> {
    http = setupPortalTestBed({ session: '' }).http;
    confirm = TestBed.inject(ConfirmService);
    fixture = TestBed.createComponent(WebhookEndpointsComponent);
    fixture.componentRef.setInput('query', { page: 1, pageSize: 20, tenantId: TENANT });
    host = fixture.nativeElement as HTMLElement;
    await settle();
    http.expectOne((request) => request.url === LIST_URL).flush(PAGE);
    await settle();
  }

  function deleteButton(): HTMLButtonElement {
    const found = host.querySelector<HTMLButtonElement>(
      'button[aria-label="Eliminar https://destino.example.com/activo"]',
    );
    if (!found) {
      throw new Error('Missing delete button');
    }

    return found;
  }

  it('load_Page_SendsTheQueryAndListsActiveAndRemovedEndpoints', async () => {
    await open();

    expect(host.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(host.textContent).toContain('Activo');
    expect(host.textContent).toContain('Eliminado');
    expect(host.textContent).toContain('05/12/2026 22:00:00');
  });

  it('load_QueryWithTenant_SendsItToTheApi', async () => {
    http = setupPortalTestBed({ session: '' }).http;
    fixture = TestBed.createComponent(WebhookEndpointsComponent);
    fixture.componentRef.setInput('query', { page: 2, pageSize: 50, tenantId: TENANT });
    await settle();

    const request = http.expectOne((candidate) => candidate.url === LIST_URL);

    expect(request.request.params.get('tenantId')).toBe(TENANT);
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('50');
  });

  it('render_RemovedEndpoint_OffersNoDeleteButton', async () => {
    await open();

    expect(host.querySelectorAll('button[aria-label^="Eliminar "]')).toHaveLength(1);
  });

  it('remove_Pressed_AsksBeforeCallingTheApi', async () => {
    await open();

    deleteButton().click();
    await settle();

    expect(confirm.pending()?.title).toBe('¿Eliminar el webhook?');
    expect(confirm.pending()?.confirmLabel).toBe('Eliminar webhook');
    expect(confirm.pending()?.message).toContain('Empresa Uno SAC');
    http.expectNone((request) => request.method === 'DELETE');
  });

  it('remove_ConfirmationRefused_DeletesNothingAndKeepsTheList', async () => {
    await open();
    deleteButton().click();
    await settle();

    confirm.answer(false);
    await settle();

    http.expectNone((request) => request.method === 'DELETE');
    http.expectNone((request) => request.url === LIST_URL);
    expect(TestBed.inject(NotificationService).notifications()).toHaveLength(0);
  });

  it('remove_Confirmed_DeletesTheEndpointOfThatTenantAndReloads', async () => {
    await open();
    deleteButton().click();
    await settle();

    confirm.answer(true);
    await settle();
    const request = http.expectOne(
      (candidate) =>
        candidate.method === 'DELETE' &&
        candidate.url === `/api/v1/admin/tenants/${TENANT}/webhooks/${ACTIVE}`,
    );
    request.flush(null, { status: 204, statusText: 'No Content' });
    await settle();

    expect(TestBed.inject(NotificationService).notifications()[0].message).toBe(
      'Webhook eliminado.',
    );
    http.expectOne((candidate) => candidate.url === LIST_URL).flush(PAGE);
  });

  it('remove_ServerRejects_ShowsTheErrorAndReloadsTheList', async () => {
    await open();
    deleteButton().click();
    await settle();
    confirm.answer(true);
    await settle();

    http
      .expectOne((candidate) => candidate.method === 'DELETE')
      .flush(
        { code: 'Webhook.NotFound', message: 'El webhook ya no existe.' },
        { status: 404, statusText: 'Not Found' },
      );
    await settle();

    expect(TestBed.inject(NotificationService).notifications()[0].level).toBe('error');
    http.expectOne((candidate) => candidate.url === LIST_URL).flush(PAGE);
  });
});
