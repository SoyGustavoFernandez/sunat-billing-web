import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { PfxInputComponent } from '../../shared/components/pfx-input/pfx-input.component';
import { ClipboardWriter } from '../../shared/services/clipboard-writer.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { TenantCreatePage } from './tenant-create.page';

const ISSUED_KEY = 'fake-tenant-key-not-real';
const REGISTERED = {
  tenantId: '33333333-3333-3333-3333-333333333333',
  ruc: '20131312955',
  apiKey: ISSUED_KEY,
  certificate: { thumbprint: 'AB', subject: 'CN=Test', notAfter: '2027-01-01T00:00:00Z' },
  createdAt: '2026-01-01T00:00:00Z',
};

describe('TenantCreatePage', () => {
  let fixture: ComponentFixture<TenantCreatePage>;
  let host: HTMLElement;
  let http: HttpTestingController;
  let context: ReturnType<typeof setupPortalTestBed>;
  const write = vi.fn<ClipboardWriter['write']>(() => Promise.resolve(true));

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    context = setupPortalTestBed({ session: '' });
    http = context.http;
    TestBed.inject(ClipboardWriter).write = write;
    fixture = TestBed.createComponent(TenantCreatePage);
    host = fixture.nativeElement as HTMLElement;
    await settle();
  });

  function type(id: string, value: string): void {
    const input = host.querySelector<HTMLInputElement>(`#${id}`);
    if (!input) {
      throw new Error(`Missing field ${id}`);
    }

    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function press(label: string): void {
    [...host.querySelectorAll('button')]
      .find((button) => button.textContent.trim() === label)
      ?.click();
  }

  async function submit(): Promise<void> {
    host.querySelector('form')?.dispatchEvent(new Event('submit'));
    await settle();
  }

  async function fillAndSubmit(): Promise<void> {
    type('ruc', '20131312955');
    type('legalName', 'Empresa de Prueba SAC');
    type('ubigeo', '150101');
    type('department', 'Lima');
    type('province', 'Lima');
    type('district', 'Lima');
    type('addressLine', 'Av. Siempre Viva 123');
    type('solUser', 'MODDATOS');
    type('solPassword', 'fake-sol-password-not-real');
    const picker = fixture.debugElement.query(By.directive(PfxInputComponent));
    (picker.componentInstance as PfxInputComponent).content.emit('QUJD');
    await submit();
  }

  async function register(): Promise<void> {
    await fillAndSubmit();
    http.expectOne('/api/v1/tenants').flush(REGISTERED);
    await settle();
  }

  function secretBox(): HTMLInputElement | null {
    return host.querySelector<HTMLInputElement>('app-one-time-secret input');
  }

  it('submit_EmptyForm_SendsNothing', async () => {
    await submit();

    http.expectNone('/api/v1/tenants');
    expect(host.querySelector('#ruc-error')?.textContent.trim()).not.toBe('');
  });

  it('submit_ValidForm_ShowsTheKeyOnceAndStoresItNowhere', async () => {
    await register();

    expect(secretBox()?.value).toBe(ISSUED_KEY);
    expect(host.querySelector('form')).toBeNull();
    const stored = JSON.stringify([
      Array.from({ length: context.store.length }, (_, index) =>
        context.store.getItem(context.store.key(index) ?? ''),
      ),
      Object.entries(sessionStorage),
    ]);
    expect(stored).not.toContain(ISSUED_KEY);
    expect(TestBed.inject(Router).url).not.toContain(ISSUED_KEY);

    press('Ya lo guardé, ocultar');
    await settle();

    expect(secretBox()).toBeNull();
    expect(host.innerHTML).not.toContain(ISSUED_KEY);
  });

  it('canLeave_KeyNotCopied_AsksBeforeLosingIt', async () => {
    await register();
    const confirm = TestBed.inject(ConfirmService);

    const leaving = fixture.componentInstance.canLeave();

    expect(confirm.pending()?.title).toContain('sin copiar');
    confirm.answer(false);
    await expect(leaving).resolves.toBe(false);
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
  });

  it('canLeave_KeyCopied_LeavesWithoutQuestions', async () => {
    await register();

    press('Copiar');
    await settle();

    expect(write).toHaveBeenCalledWith(ISSUED_KEY);
    expect(fixture.componentInstance.canLeave()).toBe(true);
  });

  it('submit_ServerValidation_MarksTheFieldAndKeepsTheForm', async () => {
    await fillAndSubmit();

    http
      .expectOne('/api/v1/tenants')
      .flush(
        { code: 'Request.Validation', errors: { 'address.ubigeo': ['Tenant.Ubigeo.Invalid'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await settle();

    expect(host.querySelector('#ubigeo')?.getAttribute('aria-invalid')).toBe('true');
    expect(host.querySelector<HTMLInputElement>('#ruc')?.value).toBe('20131312955');
  });

  it('submit_DuplicatedRuc_MarksTheRuc', async () => {
    await fillAndSubmit();

    http
      .expectOne('/api/v1/tenants')
      .flush({ code: 'Tenant.Ruc.Duplicated' }, { status: 409, statusText: 'Conflict' });
    await settle();

    expect(host.querySelector('#ruc')?.getAttribute('aria-invalid')).toBe('true');
  });
});
