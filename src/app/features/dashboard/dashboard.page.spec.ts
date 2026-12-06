import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { Overview } from '../../core/api/models/overview.model';
import { DashboardPage } from './dashboard.page';

const COUNTS = { today: 2, last7Days: 5, month: 9, total: 40 };
const OVERVIEW: Overview = {
  generatedAt: '2026-01-15T15:00:00Z',
  today: '2026-01-15',
  activeTenants: 3,
  issued: COUNTS,
  byStatus: {
    pending: 0,
    sending: 0,
    accepted: 8,
    rejected: 1,
    error: 0,
    needsReview: 0,
    voiding: 0,
    voided: 0,
    observed: 0,
    queued: 0,
  },
  acceptanceRate: 0.8889,
  pendingVoidBatches: 0,
  failedWebhookDeliveries: 0,
  certificateAlerts: [],
  certificateAlertsTotal: 0,
  tenants: [],
  tenantsTotal: 0,
};
const EMPTY_PAGE = { items: [], page: 1, pageSize: 10, total: 0 };

describe('DashboardPage auto refresh', () => {
  let fixture: ComponentFixture<DashboardPage>;
  let host: HTMLElement;
  let http: HttpTestingController;
  let visibility: DocumentVisibilityState;

  async function pass(seconds: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(seconds * 1000);
    TestBed.tick();
  }

  function pending(): TestRequest[] {
    return http.match((request) => request.url.startsWith('/api/v1/admin/'));
  }

  function flush(requests: TestRequest[]): void {
    for (const request of requests) {
      request.flush(request.request.url.endsWith('/overview') ? OVERVIEW : EMPTY_PAGE);
    }
  }

  async function choose(seconds: number): Promise<void> {
    const select = host.querySelector<HTMLSelectElement>('#autoRefresh');
    if (!select) {
      throw new Error('Missing the refresh selector');
    }

    select.value = String(seconds);
    select.dispatchEvent(new Event('change'));
    TestBed.tick();
    await pass(0);
  }

  async function setVisibility(state: DocumentVisibilityState): Promise<void> {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
    await pass(0);
  }

  beforeEach(async () => {
    vi.useFakeTimers();
    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visibility,
    });
    http = setupPortalTestBed({ session: '' }).http;
    fixture = TestBed.createComponent(DashboardPage);
    host = fixture.nativeElement as HTMLElement;
    TestBed.tick();
    await pass(0);
  });

  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(document, 'visibilityState');
  });

  it('init_AutoRefreshOff_ReadsOnceOnly', async () => {
    const first = pending();
    expect(first).toHaveLength(3);
    flush(first);

    await pass(300);

    expect(pending()).toHaveLength(0);
    expect(host.textContent).toContain('88.9 %');
  });

  it('autoRefresh_ThirtySeconds_ReadsAgainOnEveryPeriod', async () => {
    flush(pending());
    await choose(30);

    await pass(29);
    expect(pending()).toHaveLength(0);
    await pass(1);
    const second = pending();
    expect(second).toHaveLength(3);
    flush(second);
    await pass(30);

    expect(pending()).toHaveLength(3);
  });

  it('autoRefresh_RequestStillPending_DoesNotOverlap', async () => {
    flush(pending());
    await choose(30);
    await pass(30);
    const slow = pending();

    await pass(90);

    expect(pending()).toHaveLength(0);
    expect(slow.every((request) => !request.cancelled)).toBe(true);
  });

  it('autoRefresh_HiddenTab_PausesUntilVisible', async () => {
    flush(pending());
    await choose(30);
    await setVisibility('hidden');

    await pass(120);
    expect(pending()).toHaveLength(0);
    await setVisibility('visible');
    await pass(30);

    expect(pending()).toHaveLength(3);
  });

  it('autoRefresh_LeavingThePage_Stops', async () => {
    flush(pending());
    await choose(60);

    fixture.destroy();
    await pass(180);

    expect(pending()).toHaveLength(0);
  });

  it('autoRefresh_RateLimited_WaitsForRetryAfter', async () => {
    const [limited, ...others] = pending();
    limited.flush('', {
      status: 429,
      statusText: 'Too Many Requests',
      headers: { 'Retry-After': '100' },
    });
    expect(others).toHaveLength(2);
    await pass(0);
    await choose(30);

    await pass(90);
    expect(pending()).toHaveLength(0);
    await pass(30);

    expect(pending()).toHaveLength(3);
  });
});
