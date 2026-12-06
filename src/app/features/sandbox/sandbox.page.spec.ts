import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { AuthService } from '../../core/auth/auth.service';
import { SunatEnvironmentName } from '../../core/api/models/system.model';
import { ConfirmService } from '../../shared/services/confirm.service';
import { SandboxPage } from './sandbox.page';

describe('SandboxPage', () => {
  let fixture: ComponentFixture<SandboxPage>;
  let host: HTMLElement;
  let http: HttpTestingController;

  async function open(environment: SunatEnvironmentName | null): Promise<void> {
    http = setupPortalTestBed({ session: '' }).http;
    if (environment !== null) {
      TestBed.inject(AuthService).setSystem({
        environment,
        sandboxEnabled: environment === 'BETA',
        apiVersion: '1.0.0',
        serverTime: '2026-01-15T15:00:00Z',
        limaDate: '2026-01-15',
      });
    }

    fixture = TestBed.createComponent(SandboxPage);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  it.each([
    ['PROD' as const, 'efectos reales'],
    [null, 'No pude confirmar el entorno'],
  ])('init_NotBeta_ExplainsWhyItIsDisabled %s', async (environment, reason) => {
    await open(environment);

    expect(host.textContent).toContain(reason);
    expect(host.querySelector('form')).toBeNull();
    http.expectNone(() => true);
  });

  it('init_Beta_WarnsAboutCorrelativesAndWebhooks', async () => {
    await open('BETA');

    expect(host.textContent).toContain('consumen correlativos');
    expect(host.textContent).toContain('webhooks');
    expect(host.querySelector<HTMLInputElement>('#sandboxSeries')?.value).toBe('BQA1');
    expect(host.querySelector<HTMLInputElement>('#issueDate')?.value).toBe('2026-01-15');
  });

  it('submit_WithoutCompany_SendsNoDocument', async () => {
    await open('BETA');

    host.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    http.expectNone((request) => request.method === 'POST');
    expect(host.textContent).toContain('Elige la empresa emisora');
  });

  describe('after an unknown outcome', () => {
    const TENANT = '55555555-5555-4555-8555-555555555555';
    const INVOICES = `/api/v1/admin/tenants/${TENANT}/documents/invoices`;

    async function settle(): Promise<void> {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    }

    function lockedFieldset(): HTMLFieldSetElement | null {
      return host.querySelector<HTMLFieldSetElement>('fieldset.form-lock');
    }

    function press(label: string): void {
      [...host.querySelectorAll('button')]
        .find((button) => button.textContent.trim() === label)
        ?.click();
    }

    async function sendFirstAttempt(): Promise<void> {
      await open('BETA');
      http.expectOne('/api/v1/admin/tenants?pageSize=100').flush({
        items: [{ tenantId: TENANT, ruc: '20131312955', legalName: 'Uno', isActive: true }],
        page: 1,
        pageSize: 100,
        total: 1,
      });
      await settle();
      const select = host.querySelector('select');
      if (!select) {
        throw new Error('Missing company selector');
      }

      select.value = TENANT;
      select.dispatchEvent(new Event('change'));
      await settle();
      host.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settle();
    }

    it('submit_NetworkFailure_LocksTheFormAndRetriesTheOriginalContent', async () => {
      await sendFirstAttempt();
      const first = http.expectOne(INVOICES);
      first.error(new ProgressEvent('error'));
      await settle();
      expect(lockedFieldset()?.disabled).toBe(true);

      // Whatever happens to the controls, the retry must not carry other content
      const form = (fixture.componentInstance as unknown as { form: FormGroup }).form;
      form.get('lines.0.description')?.setValue('OTRO PRODUCTO');
      host.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settle();

      const second = http.expectOne(INVOICES);
      expect(second.request.body).toEqual(first.request.body);
    });

    it('prepareAnother_AfterUnknownOutcome_ReopensTheFormWithANewExternalId', async () => {
      await sendFirstAttempt();
      const first = http.expectOne(INVOICES);
      first.error(new ProgressEvent('error'));
      await settle();

      press('Preparar otro comprobante');
      await settle();
      // The question about the unknown outcome must be accepted first
      TestBed.inject(ConfirmService).answer(true);
      await settle();

      expect(lockedFieldset()?.disabled).toBe(false);
      host.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settle();
      const next = http.expectOne(INVOICES);
      expect((next.request.body as { externalId: string }).externalId).not.toBe(
        (first.request.body as { externalId: string }).externalId,
      );
    });

    it('submit_ValidationRejection_KeepsTheFormOpenToFixIt', async () => {
      await sendFirstAttempt();

      http
        .expectOne(INVOICES)
        .flush(
          { code: 'Request.Validation', errors: { series: ['Document.Series.Invalid'] } },
          { status: 400, statusText: 'Bad Request' },
        );
      await settle();

      expect(lockedFieldset()?.disabled).toBe(false);
    });
  });
});
