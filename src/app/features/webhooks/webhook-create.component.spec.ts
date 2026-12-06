import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { ConfirmService } from '../../shared/services/confirm.service';
import { WebhookCreateComponent } from './webhook-create.component';

const TENANT = '11111111-1111-4111-8111-111111111111';
const CREATE_URL = `/api/v1/admin/tenants/${TENANT}/webhooks`;
const SIGNING_SECRET = 'fake-signing-secret-not-real';

describe('WebhookCreateComponent', () => {
  let fixture: ComponentFixture<WebhookCreateComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;
  let confirm: ConfirmService;
  let created: number;
  let closed: number;

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function open(initialTenantId = TENANT): Promise<void> {
    http = setupPortalTestBed({ session: '' }).http;
    confirm = TestBed.inject(ConfirmService);
    fixture = TestBed.createComponent(WebhookCreateComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('initialTenantId', initialTenantId);
    created = 0;
    closed = 0;
    fixture.componentInstance.created.subscribe(() => created++);
    fixture.componentInstance.closed.subscribe(() => closed++);
    host = fixture.nativeElement as HTMLElement;
    document.body.append(host);
    await settle();
    http
      .match((request) => request.url === '/api/v1/admin/tenants')
      .forEach((request) => {
        request.flush({ items: [], page: 1, pageSize: 100, total: 0 });
      });
    await settle();
  }

  function typeUrl(value: string): void {
    const input = host.querySelector<HTMLInputElement>('#webhookUrl');
    if (!input) {
      throw new Error('Missing URL field');
    }

    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function tick(eventValue: string): void {
    const box = host.querySelector<HTMLInputElement>(`input[type=checkbox][value="${eventValue}"]`);
    if (!box) {
      throw new Error(`Missing event ${eventValue}`);
    }

    box.click();
  }

  function press(label: string): void {
    const found = [...host.querySelectorAll('button')].find(
      (button) => button.textContent.trim() === label,
    );
    if (!found) {
      throw new Error(`Missing button ${label}`);
    }

    found.click();
  }

  async function submit(): Promise<void> {
    host.querySelector('form')?.dispatchEvent(new Event('submit'));
    await settle();
  }

  function posts(): TestRequest[] {
    return http.match((request) => request.method === 'POST');
  }

  async function createSuccessfully(): Promise<void> {
    typeUrl('https://destino.example.com/hook');
    tick('document.accepted');
    tick('void.rejected');
    await submit();
    http.expectOne(CREATE_URL).flush({
      id: '22222222-2222-4222-8222-222222222222',
      url: 'https://destino.example.com/hook',
      events: ['document.accepted', 'void.rejected'],
      secret: SIGNING_SECRET,
      createdAt: '2026-12-06T03:00:00Z',
    });
    await settle();
  }

  afterEach(() => {
    host.remove();
  });

  it('submit_ValidData_PostsTheUrlAndTheChosenEventsToTheTenant', async () => {
    await open();
    typeUrl('https://destino.example.com/hook');
    tick('document.accepted');
    tick('void.rejected');

    await submit();

    const request = http.expectOne(CREATE_URL);
    expect(request.request.body).toEqual({
      url: 'https://destino.example.com/hook',
      events: ['document.accepted', 'void.rejected'],
    });
    request.flush({
      id: '22222222-2222-4222-8222-222222222222',
      url: 'https://destino.example.com/hook',
      events: ['document.accepted', 'void.rejected'],
      secret: SIGNING_SECRET,
      createdAt: '2026-12-06T03:00:00Z',
    });
    await settle();
    expect(created).toBe(1);
  });

  it('submit_HttpUrl_IsRefusedWithoutCallingTheApi', async () => {
    await open();
    typeUrl('http://destino.example.com/hook');
    tick('document.accepted');

    await submit();

    expect(posts()).toHaveLength(0);
    expect(host.querySelector('#webhookUrl-error')?.textContent.trim()).not.toBe('');
    expect(host.querySelector('#webhookUrl')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('submit_EmptyUrl_IsRefusedWithoutCallingTheApi', async () => {
    await open();
    tick('document.accepted');

    await submit();

    expect(posts()).toHaveLength(0);
    expect(host.querySelector('#webhookUrl-error')?.textContent.trim()).not.toBe('');
  });

  it('submit_NoEvents_AsksForAtLeastOneAndCallsNothing', async () => {
    await open();
    typeUrl('https://destino.example.com/hook');

    await submit();

    expect(posts()).toHaveLength(0);
    expect(host.querySelector('#webhookEvents-error')?.textContent).toBe(
      'Elige al menos un evento.',
    );
  });

  it('submit_EventRemovedAgain_AsksForAtLeastOne', async () => {
    await open();
    typeUrl('https://destino.example.com/hook');
    tick('document.accepted');
    tick('document.accepted');

    await submit();

    expect(posts()).toHaveLength(0);
  });

  it('submit_NoTenantChosen_AsksForTheCompany', async () => {
    await open('');
    typeUrl('https://destino.example.com/hook');
    tick('document.accepted');

    await submit();

    expect(posts()).toHaveLength(0);
    expect(host.querySelector('.alert--critical')?.textContent).toContain(
      'Elige la empresa del webhook.',
    );
  });

  it('submit_DoublePress_SendsASingleRequest', async () => {
    await open();
    typeUrl('https://destino.example.com/hook');
    tick('document.accepted');

    await submit();
    await submit();

    expect(posts()).toHaveLength(1);
  });

  it('submit_ServerRefusesTheUrl_ShowsTheMessageAndKeepsTheForm', async () => {
    await open();
    typeUrl('https://192.168.0.1/hook');
    tick('document.accepted');
    await submit();

    http
      .expectOne(CREATE_URL)
      .flush(
        { code: 'Webhook.Url.NotAllowed', message: 'La URL no está permitida.' },
        { status: 400, statusText: 'Bad Request' },
      );
    await settle();

    expect(host.querySelector('.alert--critical')?.textContent).toContain(
      'dirección pública con https',
    );
    expect(host.querySelector('#webhookUrl')).not.toBeNull();
    expect(host.querySelector('app-one-time-secret')).toBeNull();
    expect(created).toBe(0);
  });

  it('create_Done_ShowsTheSecretOnce', async () => {
    await open();

    await createSuccessfully();

    expect(host.querySelector<HTMLInputElement>('app-one-time-secret input')?.value).toBe(
      SIGNING_SECRET,
    );
    expect(host.querySelector('#webhookUrl')).toBeNull();
  });

  it('hide_SecretHidden_LeavesNoTraceAndClosesTheDialog', async () => {
    await open();
    await createSuccessfully();

    press('Ya lo guardé, ocultar');
    await settle();

    expect(host.innerHTML).not.toContain(SIGNING_SECRET);
    expect(closed).toBe(1);
    expect(confirm.pending()).toBeNull();
  });

  it('canClose_SecretNotCopied_AsksBeforeLosingIt', async () => {
    await open();
    await createSuccessfully();

    const closing = fixture.componentInstance.canClose();

    expect(confirm.pending()?.title).toBe('¿Cerrar sin copiar el secreto?');
    confirm.answer(false);
    await expect(closing).resolves.toBe(false);
  });

  it('dismiss_SecretNotCopiedAndRefused_KeepsTheSecretOnScreen', async () => {
    await open();
    await createSuccessfully();

    press('Cerrar');
    await settle();
    confirm.answer(false);
    await settle();

    expect(closed).toBe(0);
    expect(host.querySelector<HTMLInputElement>('app-one-time-secret input')?.value).toBe(
      SIGNING_SECRET,
    );
  });

  it('dismiss_SecretNotCopiedAndAccepted_ClosesAndForgetsIt', async () => {
    await open();
    await createSuccessfully();

    press('Cerrar');
    await settle();
    confirm.answer(true);
    await settle();

    expect(closed).toBe(1);
    expect(host.innerHTML).not.toContain(SIGNING_SECRET);
  });

  it('canClose_NothingToLose_AllowsLeavingWithoutAsking', async () => {
    await open();

    expect(fixture.componentInstance.canClose()).toBe(true);
    expect(confirm.pending()).toBeNull();
  });

  it('canClose_CreationInProgress_AsksBeforeLeaving', async () => {
    await open();
    typeUrl('https://destino.example.com/hook');
    tick('document.accepted');
    await submit();

    const closing = fixture.componentInstance.canClose();

    expect(confirm.pending()?.title).toBe('¿Salir con el alta en curso?');
    confirm.answer(false);
    await expect(closing).resolves.toBe(false);
    http.expectOne(CREATE_URL);
  });

  it('dismiss_CancelPressed_ClosesAndClearsTheForm', async () => {
    await open();
    typeUrl('https://destino.example.com/hook');

    press('Cancelar');
    await settle();

    expect(closed).toBe(1);
  });
});
