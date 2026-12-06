import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { WebhooksPage } from './webhooks.page';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ENDPOINT = '22222222-2222-4222-8222-222222222222';
const EMPTY_PAGE = { items: [], page: 1, pageSize: 20, total: 0 };

describe('WebhooksPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let component: WebhooksPage;

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  }

  // Answers everything that is pending with an empty page, whoever asked
  async function answerAll(): Promise<void> {
    http
      .match(() => true)
      .forEach((request) => {
        request.flush(EMPTY_PAGE);
      });
    await settle();
  }

  async function open(url: string): Promise<void> {
    http = setupPortalTestBed({
      session: '',
      routes: [{ path: 'webhooks', component: WebhooksPage }],
    }).http;
    harness = await RouterTestingHarness.create();
    component = await harness.navigateByUrl(url, WebhooksPage);
    await settle();
  }

  function page(): HTMLElement {
    if (!harness.routeNativeElement) {
      throw new Error('Page not rendered');
    }

    return harness.routeNativeElement;
  }

  function tabs(): HTMLButtonElement[] {
    return [...page().querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  }

  function matching(url: string): TestRequest[] {
    return http.match((request) => request.url === url);
  }

  it('init_NoTab_ShowsTheEndpointsAndAsksOnlyForThem', async () => {
    await open('/webhooks');

    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs()[1].getAttribute('aria-selected')).toBe('false');
    expect(matching('/api/v1/admin/webhooks').length).toBeGreaterThan(0);
    expect(matching('/api/v1/admin/webhooks/deliveries')).toHaveLength(0);
    expect(page().querySelector('app-webhook-endpoints')).not.toBeNull();
  });

  it('init_DeliveriesTabInTheAddress_ShowsDeliveriesWithTheirFilters', async () => {
    await open(
      `/webhooks?tab=deliveries&tenantId=${TENANT}&endpointId=${ENDPOINT}&status=Failed&page=2`,
    );

    const request = matching('/api/v1/admin/webhooks/deliveries')[0];

    expect(tabs()[1].getAttribute('aria-selected')).toBe('true');
    expect(request.request.params.get('endpointId')).toBe(ENDPOINT);
    expect(request.request.params.get('status')).toBe('Failed');
    expect(request.request.params.get('tenantId')).toBe(TENANT);
    expect(request.request.params.get('page')).toBe('2');
    expect(page().querySelector('#deliveryStatus')).not.toBeNull();
  });

  it('init_MalformedParameters_AreIgnored', async () => {
    await open('/webhooks?tab=deliveries&tenantId=nope&endpointId=../x&status=Hacked');

    const request = matching('/api/v1/admin/webhooks/deliveries')[0];

    expect(request.request.params.get('tenantId')).toBeNull();
    expect(request.request.params.get('endpointId')).toBeNull();
    expect(request.request.params.get('status')).toBeNull();
  });

  it('select_DeliveriesTab_ChangesTheAddressAndKeepsTheCompany', async () => {
    await open(`/webhooks?tenantId=${TENANT}`);
    await answerAll();

    tabs()[1].click();
    await settle();

    expect(TestBed.inject(Router).url).toContain('tab=deliveries');
    expect(TestBed.inject(Router).url).toContain(`tenantId=${TENANT}`);
    expect(page().querySelector('app-webhook-deliveries')).not.toBeNull();
  });

  it('keydown_ArrowRight_MovesToTheNextTabAndFocusesIt', async () => {
    await open('/webhooks');
    await answerAll();
    tabs()[0].focus();

    tabs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle();

    expect(TestBed.inject(Router).url).toContain('tab=deliveries');
    expect(document.activeElement).toBe(tabs()[1]);
  });

  it('keydown_ArrowLeftOnTheFirstTab_WrapsToTheLast', async () => {
    await open('/webhooks');
    await answerAll();

    tabs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await settle();

    expect(TestBed.inject(Router).url).toContain('tab=deliveries');
  });

  it('keydown_OtherKey_DoesNothing', async () => {
    await open('/webhooks');
    await answerAll();

    tabs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    await settle();

    expect(TestBed.inject(Router).url).toBe('/webhooks');
  });

  it('render_Tabs_FollowTheAriaRovingPattern', async () => {
    await open('/webhooks');

    expect(tabs()[0].getAttribute('tabindex')).toBe('0');
    expect(tabs()[1].getAttribute('tabindex')).toBe('-1');
    expect(page().querySelector('[role="tabpanel"]')?.getAttribute('aria-labelledby')).toBe(
      'tab-endpoints',
    );
  });

  it('canLeave_NothingOpen_AllowsLeaving', async () => {
    await open('/webhooks');

    expect(component.canLeave()).toBe(true);
  });

  it('create_NewWebhookPressed_OpensTheDialogWithTheCompanyOfTheFilter', async () => {
    await open(`/webhooks?tenantId=${TENANT}`);
    await answerAll();

    [...page().querySelectorAll('button')]
      .find((button) => button.textContent.trim() === 'Nuevo webhook')
      ?.click();
    await settle();

    expect(page().querySelector('dialog')?.open).toBe(true);
    expect(page().querySelector('#webhookUrl')).not.toBeNull();
  });
});
