import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { TenantDetail } from '../../core/api/models/tenant.model';
import { ConfirmService } from '../../shared/services/confirm.service';
import { TenantDetailPage } from './tenant-detail.page';

const ID = '66666666-6666-4666-8666-666666666666';
const DETAIL_URL = `/api/v1/admin/tenants/${ID}`;
const ROTATED_KEY = 'fake-rotated-key-not-real';
const DETAIL: TenantDetail = {
  tenantId: ID,
  ruc: '20131312955',
  legalName: 'Empresa Uno SAC',
  tradeName: null,
  isActive: true,
  address: {
    ubigeo: '150101',
    department: 'LIMA',
    province: 'LIMA',
    district: 'LIMA',
    urbanization: null,
    addressLine: 'Av. Siempre Viva 123',
    establishmentCode: '0000',
  },
  consultationUrl: null,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-02T10:00:00Z',
  certificate: {
    thumbprint: 'ABCDEF',
    subject: 'CN=Uno',
    notBefore: '2026-01-01T00:00:00Z',
    notAfter: '2027-01-01T00:00:00Z',
    daysRemaining: 200,
    isValid: true,
  },
  sol: { user: 'MODDATOS', updatedAt: '2026-01-01T10:00:00Z' },
  apiKeys: [
    {
      id: 'k1',
      prefix: 'pre12345',
      createdAt: '2026-01-01T10:00:00Z',
      expiresAt: null,
      revokedAt: null,
      isUsable: true,
    },
  ],
  apiKeysTotal: 80,
  counters: {
    documents: 4,
    byStatus: {
      pending: 0,
      sending: 0,
      accepted: 4,
      rejected: 0,
      error: 0,
      needsReview: 0,
      voiding: 0,
      voided: 0,
      observed: 0,
      queued: 0,
    },
    voidBatches: 0,
    activeWebhooks: 1,
    failedWebhookDeliveries: 0,
  },
};

describe('TenantDetailPage', () => {
  let fixture: ComponentFixture<TenantDetailPage>;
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
    fixture = TestBed.createComponent(TenantDetailPage);
    fixture.componentRef.setInput('id', ID);
    host = fixture.nativeElement as HTMLElement;
    await settle();
    http.expectOne(DETAIL_URL).flush(DETAIL);
    await settle();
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

  async function rotateAccepting(): Promise<void> {
    press('Rotar API Key');
    await settle();
    confirm.answer(true);
    await settle();
    http.expectOne(`${DETAIL_URL}/api-keys/rotate`).flush({
      apiKey: ROTATED_KEY,
      previousKeyExpiresAt: '2026-12-07T10:00:00Z',
    });
    await settle();
    http.match(DETAIL_URL).forEach((request) => {
      request.flush(DETAIL);
    });
    await settle();
  }

  function secretBox(): HTMLInputElement | null {
    return host.querySelector<HTMLInputElement>('app-one-time-secret input');
  }

  it('load_Detail_ShowsDataAndTruncatedKeysNoticeWithoutSecrets', async () => {
    await open();

    expect(host.querySelector('h1')?.textContent).toBe('Empresa Uno SAC');
    expect(host.textContent).toContain('pre12345');
    expect(host.textContent).toContain('80');
    expect(host.textContent).toContain('recortada');
  });

  it('rotate_Pressed_ExplainsTheTwentyFourHoursBeforeDoingAnything', async () => {
    await open();

    press('Rotar API Key');
    await settle();

    expect(confirm.pending()?.title).toBe('¿Rotar la API Key?');
    expect(confirm.pending()?.message).toContain('24 horas');
    http.expectNone(`${DETAIL_URL}/api-keys/rotate`);
  });

  it('rotate_ConfirmationRefused_SendsNothing', async () => {
    await open();
    press('Rotar API Key');
    await settle();

    confirm.answer(false);
    await settle();

    http.expectNone(`${DETAIL_URL}/api-keys/rotate`);
    expect(secretBox()).toBeNull();
  });

  it('rotate_Confirmed_ShowsTheNewKeyOnceWithTheExpiryOfTheOldOne', async () => {
    await open();

    await rotateAccepting();

    expect(secretBox()?.value).toBe(ROTATED_KEY);
    expect(host.textContent).toContain('07/12/2026 05:00:00');
  });

  it('rotate_KeyHidden_LeavesNoTraceInThePage', async () => {
    await open();
    await rotateAccepting();

    press('Ya lo guardé, ocultar');
    await settle();

    expect(secretBox()).toBeNull();
    expect(host.innerHTML).not.toContain(ROTATED_KEY);
    expect(fixture.componentInstance.canLeave()).toBe(true);
    expect(JSON.stringify(Object.entries(sessionStorage))).not.toContain(ROTATED_KEY);
  });

  it('canLeave_KeyNotCopied_AsksBeforeLosingIt', async () => {
    await open();
    await rotateAccepting();

    const leaving = fixture.componentInstance.canLeave();

    expect(confirm.pending()?.title).toContain('sin copiar');
    confirm.answer(false);
    await expect(leaving).resolves.toBe(false);
  });

  it('rotate_DoubleClickWhileRotating_SendsOneRequest', async () => {
    await open();
    press('Rotar API Key');
    await settle();
    confirm.answer(true);
    await settle();

    press('Rotando…');
    await settle();

    expect(http.match(`${DETAIL_URL}/api-keys/rotate`)).toHaveLength(1);
  });

  it('load_InvalidId_ShowsAnErrorWithoutCallingTheApi', async () => {
    http = setupPortalTestBed({ session: '' }).http;
    fixture = TestBed.createComponent(TenantDetailPage);
    fixture.componentRef.setInput('id', '../admin');
    host = fixture.nativeElement as HTMLElement;

    await settle();

    expect(host.textContent).toContain('no es válido');
    http.expectNone(() => true);
  });
});
