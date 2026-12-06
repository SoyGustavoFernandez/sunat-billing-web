import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { WebhookDelivery } from '../../core/api/models/webhook.model';
import { WebhookDeliveriesComponent } from './webhook-deliveries.component';

const LIST_URL = '/api/v1/admin/webhooks/deliveries';
const MARKUP = '<img src=x onerror=alert(1)>';

function delivery(id: string, patch: Partial<WebhookDelivery> = {}): WebhookDelivery {
  return {
    id,
    tenantId: '11111111-1111-4111-8111-111111111111',
    tenantRuc: '20131312955',
    endpointId: '22222222-2222-4222-8222-222222222222',
    url: 'https://destino.example.com/hook',
    eventType: 'document.accepted',
    status: 'Delivered',
    lastHttpStatus: 200,
    attemptCount: 1,
    lastError: null,
    payload: { documentId: id, note: MARKUP },
    createdAt: '2026-12-06T03:00:00Z',
    nextAttemptAt: null,
    deliveredAt: '2026-12-06T03:00:05Z',
    ...patch,
  };
}

const PAGE = {
  items: [
    delivery('d1'),
    delivery('d2', {
      eventType: 'document.rejected',
      status: 'Failed',
      lastHttpStatus: 500,
      attemptCount: 3,
      lastError: 'Respuesta 500',
      deliveredAt: null,
      nextAttemptAt: '2026-12-06T04:00:00Z',
    }),
  ],
  page: 1,
  pageSize: 20,
  total: 2,
};

describe('WebhookDeliveriesComponent', () => {
  let fixture: ComponentFixture<WebhookDeliveriesComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function open(): Promise<void> {
    http = setupPortalTestBed({ session: '' }).http;
    fixture = TestBed.createComponent(WebhookDeliveriesComponent);
    fixture.componentRef.setInput('query', {
      page: 1,
      pageSize: 20,
      status: 'Failed',
      endpointId: '22222222-2222-4222-8222-222222222222',
    });
    host = fixture.nativeElement as HTMLElement;
    await settle();
    http.expectOne((request) => request.url === LIST_URL).flush(PAGE);
    await settle();
  }

  function payloadButton(eventType: string): HTMLButtonElement {
    const found = host.querySelector<HTMLButtonElement>(
      `button[aria-label="Payload del evento ${eventType}"]`,
    );
    if (!found) {
      throw new Error(`Missing payload button ${eventType}`);
    }

    return found;
  }

  it('load_Query_SendsTheFiltersAndShowsStatusesInSpanish', async () => {
    http = setupPortalTestBed({ session: '' }).http;
    fixture = TestBed.createComponent(WebhookDeliveriesComponent);
    fixture.componentRef.setInput('query', { page: 1, pageSize: 20, status: 'Failed' });
    await settle();

    const request = http.expectOne((candidate) => candidate.url === LIST_URL);

    expect(request.request.params.get('status')).toBe('Failed');
  });

  it('render_Deliveries_ShowsStateAttemptsErrorAndLimaTimes', async () => {
    await open();

    const text = host.textContent;
    expect(host.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(text).toContain('Entregado');
    expect(text).toContain('Fallido');
    expect(text).toContain('Respuesta 500');
    expect(text).toContain('05/12/2026 22:00:05');
    expect(text).toContain('05/12/2026 23:00:00');
  });

  it('toggle_PayloadShown_RendersTheExactBodyAsPlainText', async () => {
    await open();

    payloadButton('document.accepted').click();
    await settle();

    const payload = host.querySelector('pre.payload');
    expect(payload?.textContent).toBe(JSON.stringify(PAGE.items[0].payload, null, 2));
    expect(payload?.textContent).toContain(MARKUP);
    expect(host.querySelector('pre.payload img')).toBeNull();
    expect(host.querySelector('img')).toBeNull();
    expect(payloadButton('document.accepted').textContent.trim()).toBe('Ocultar');
  });

  it('toggle_OtherPayload_ReplacesTheOpenOne', async () => {
    await open();
    payloadButton('document.accepted').click();
    await settle();

    payloadButton('document.rejected').click();
    await settle();

    expect(host.querySelectorAll('pre.payload')).toHaveLength(1);
    expect(payloadButton('document.accepted').textContent.trim()).toBe('Ver');
    expect(payloadButton('document.rejected').textContent.trim()).toBe('Ocultar');
  });

  it('toggle_SameButtonAgain_HidesThePayload', async () => {
    await open();
    payloadButton('document.accepted').click();
    await settle();

    payloadButton('document.accepted').click();
    await settle();

    expect(host.querySelector('pre.payload')).toBeNull();
  });

  it('reload_Pressed_AsksTheApiAgain', async () => {
    await open();

    [...host.querySelectorAll('button')]
      .find((button) => button.textContent.trim() === 'Actualizar entregas')
      ?.click();
    await settle();

    http.expectOne((candidate) => candidate.url === LIST_URL).flush(PAGE);
  });
});
