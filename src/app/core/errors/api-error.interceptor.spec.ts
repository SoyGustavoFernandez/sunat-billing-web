import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { captureError } from '../../../testing/capture-error';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { NotificationService } from '../notifications/notification.service';

const URL = '/api/v1/admin/tenants';

function setup(session: string | undefined = '') {
  const context = setupPortalTestBed({ session });
  return {
    ...context,
    client: TestBed.inject(HttpClient),
    notifications: TestBed.inject(NotificationService),
  };
}

const levels = (service: NotificationService) => service.notifications().map((item) => item.level);

describe('apiErrorInterceptor', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('intercept_InvalidPlatformKey_SignsOut', async () => {
    const { client, http, navigation, store } = setup();

    const failure = captureError(client.get(URL));
    http
      .expectOne(URL)
      .flush({ code: 'Auth.PlatformKey.Invalid' }, { status: 401, statusText: 'Unauthorized' });
    await failure;

    expect(navigation.reloadAtLogin).toHaveBeenCalledWith('invalid-key');
    expect(store.length).toBe(0);
  });

  it.each([{ code: 'Auth.Required' }, { title: 'Unauthorized' }])(
    'intercept_OtherUnauthorized_KeepsTheSession %o',
    async (body) => {
      const { client, http, navigation, notifications } = setup();

      const failure = captureError(client.get(URL));
      http.expectOne(URL).flush(body, { status: 401, statusText: 'Unauthorized' });
      await failure;

      expect(navigation.reloadAtLogin).not.toHaveBeenCalled();
      expect(levels(notifications)).toEqual(['error']);
    },
  );

  it('intercept_ForeignOriginSaysInvalidKey_KeepsTheSession', async () => {
    const { client, http, navigation } = setup();
    const foreign = 'https://other.example.test/api/v1/admin/system';

    const failure = captureError(client.get(foreign));
    http
      .expectOne(foreign)
      .flush({ code: 'Auth.PlatformKey.Invalid' }, { status: 401, statusText: 'Unauthorized' });
    await failure;

    expect(navigation.reloadAtLogin).not.toHaveBeenCalled();
  });

  it('intercept_Forbidden_Notifies', async () => {
    const { client, http, notifications } = setup();

    const failure = captureError(client.get(URL));
    http.expectOne(URL).flush({}, { status: 403, statusText: 'Forbidden' });

    expect((await failure).kind).toBe('forbidden');
    expect(levels(notifications)).toEqual(['error']);
  });

  it('intercept_RateLimited_ShowsRetryAfterAndStopsCallingUntilItPasses', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { client, http, notifications } = setup();

    const first = captureError(client.get(URL));
    http
      .expectOne(URL)
      .flush(
        { code: 'Request.RateLimited' },
        { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '60' } },
      );
    const error = await first;
    expect(error.retryAfterSeconds).toBe(60);
    expect(notifications.notifications()[0]?.message).toContain('60 s');

    const blocked = await captureError(client.get('/api/v1/admin/overview'));
    expect(blocked.status).toBe(429);
    http.expectNone('/api/v1/admin/overview');

    vi.setSystemTime(Date.now() + 61_000);
    client.get(URL).subscribe();
    http.expectOne(URL).flush({});
  });

  it('intercept_RegistrationLimit_DoesNotBlockAdminRoutes', async () => {
    const { client, http } = setup();

    const failure = captureError(client.post('/api/v1/tenants', {}));
    http
      .expectOne('/api/v1/tenants')
      .flush(
        {},
        { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '30' } },
      );
    await failure;

    client.get(URL).subscribe();
    http.expectOne(URL).flush({});
  });

  it('intercept_ServerError_NotifiesWithTraceIdAndDoesNotRetry', async () => {
    const { client, http, notifications } = setup();

    const failure = captureError(client.get(URL));
    http
      .expectOne(URL)
      .flush(
        { code: 'Server.Unexpected', traceId: 'TRACE-1' },
        { status: 500, statusText: 'Internal Server Error' },
      );
    const error = await failure;

    expect(error.kind).toBe('server');
    expect(notifications.notifications()[0]?.message).toContain('TRACE-1');
    http.expectNone(URL);
  });

  it('intercept_NetworkOrCorsFailure_Notifies', async () => {
    const { client, http, notifications } = setup();

    const failure = captureError(client.get(URL));
    http.expectOne(URL).error(new ProgressEvent('error'));

    expect((await failure).kind).toBe('network');
    expect(notifications.notifications()[0]?.message).toContain('CORS');
  });

  it('intercept_ValidationError_ExposesFieldCodesWithoutNotifying', async () => {
    const { client, http, notifications } = setup();

    const failure = captureError(client.get(URL));
    http.expectOne(URL).flush(
      {
        code: 'Request.Validation',
        detail: 'One or more fields are invalid.',
        errors: { search: ['Admin.Search.TooLong'] },
      },
      { status: 400, statusText: 'Bad Request' },
    );
    const error = await failure;

    expect(error.code).toBe('Request.Validation');
    expect(error.fieldErrors).toEqual({ search: ['Admin.Search.TooLong'] });
    expect(notifications.notifications()).toEqual([]);
  });

  it('intercept_BlobDownloadFailure_ReadsTheProblemDetails', async () => {
    const { client, http } = setup();

    const failure = captureError(client.get(URL, { responseType: 'blob' }));
    const body = new Blob([JSON.stringify({ code: 'Document.Cdr.NotAvailable' })], {
      type: 'application/problem+json',
    });
    http.expectOne(URL).flush(body, { status: 404, statusText: 'Not Found' });

    expect((await failure).code).toBe('Document.Cdr.NotAvailable');
  });
});
