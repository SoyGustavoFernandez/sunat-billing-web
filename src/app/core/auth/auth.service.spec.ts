import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { captureError } from '../../../testing/capture-error';
import { FAKE_KEY, setupPortalTestBed } from '../../../testing/portal-testbed';
import { AdminSystemInfo } from '../api/models/system.model';
import { NotificationService } from '../notifications/notification.service';
import { AuthService } from './auth.service';
import { API_BASE_URL_ENTRY, PLATFORM_KEY_ENTRY } from './session-storage.token';

const SYSTEM: AdminSystemInfo = {
  environment: 'BETA',
  sandboxEnabled: true,
  apiVersion: '1.0.0',
  serverTime: '2026-12-05T17:27:47Z',
  limaDate: '2026-12-05',
};

describe('AuthService', () => {
  it('login_AcceptedKey_StoresSessionAndSystemInfo', async () => {
    const { http, store } = setupPortalTestBed();
    const auth = TestBed.inject(AuthService);

    const result = firstValueFrom(auth.login(`  ${FAKE_KEY}  `, 'http://localhost:5080/'));
    const request = http.expectOne('http://localhost:5080/api/v1/admin/system');
    expect(request.request.headers.get('X-Platform-Key')).toBe(FAKE_KEY);
    expect(request.request.redirect).toBe('error');
    expect(request.request.urlWithParams).not.toContain(FAKE_KEY);
    request.flush(SYSTEM);

    await expect(result).resolves.toEqual(SYSTEM);
    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.apiBaseUrl()).toBe('http://localhost:5080');
    expect(auth.system()).toEqual(SYSTEM);
    expect(store.getItem(PLATFORM_KEY_ENTRY)).toBe(FAKE_KEY);
    expect(store.getItem(API_BASE_URL_ENTRY)).toBe('http://localhost:5080');
    http.verify();
  });

  it('login_RejectedKey_StaysSignedOutWithoutNotifications', async () => {
    const { http, store, navigation } = setupPortalTestBed();
    const auth = TestBed.inject(AuthService);

    const failure = captureError(auth.login(FAKE_KEY, ''));
    http
      .expectOne('/api/v1/admin/system')
      .flush(
        { code: 'Auth.PlatformKey.Invalid', status: 401 },
        { status: 401, statusText: 'Unauthorized' },
      );

    const error = await failure;
    expect(error.status).toBe(401);
    expect(error.message).toBe('La clave de plataforma no es válida.');
    expect(auth.isAuthenticated()).toBe(false);
    expect(store.length).toBe(0);
    expect(navigation.reloadAtLogin).not.toHaveBeenCalled();
    expect(TestBed.inject(NotificationService).notifications()).toEqual([]);
  });

  it('login_UnexpectedBody_IsNotAccepted', async () => {
    const { http } = setupPortalTestBed();
    const auth = TestBed.inject(AuthService);

    const failure = captureError(auth.login(FAKE_KEY, ''));
    http.expectOne('/api/v1/admin/system').flush({ hello: 'world' });

    expect((await failure).code).toBe('Portal.Response.Invalid');
    expect(auth.isAuthenticated()).toBe(false);
  });

  it.each([
    ['http://api.example.test', FAKE_KEY, 'Portal.ApiUrl.Invalid'],
    ['', 'has spaces inside', 'Portal.PlatformKey.Malformed'],
    ['', 'clave-con-eñe', 'Portal.PlatformKey.Malformed'],
  ])('login_InvalidInput_FailsWithoutAnyRequest "%s" "%s"', async (url, key, code) => {
    const { http } = setupPortalTestBed();

    const error = await captureError(TestBed.inject(AuthService).login(key, url));

    expect(error.code).toBe(code);
    http.expectNone(() => true);
  });

  it('constructor_StoredSession_IsRestored', () => {
    setupPortalTestBed({ session: 'https://api.example.test' });

    const auth = TestBed.inject(AuthService);

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.apiBaseUrl()).toBe('https://api.example.test');
    expect(auth.platformKey()).toBe(FAKE_KEY);
  });

  it('constructor_TamperedBaseUrl_IsDiscarded', () => {
    setupPortalTestBed({ session: 'http://attacker.example.test' });

    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(false);
  });

  it('logout_OpenSession_ForgetsEverythingAndReloads', () => {
    const { store, navigation } = setupPortalTestBed({ session: '' });
    const auth = TestBed.inject(AuthService);
    auth.setSystem(SYSTEM);

    auth.logout();

    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.platformKey()).toBeNull();
    expect(auth.system()).toBeNull();
    expect(store.length).toBe(0);
    expect(navigation.reloadAtLogin).toHaveBeenCalledWith('user');
  });
});

describe('AuthService with the real session store', () => {
  afterEach(() => {
    window.sessionStorage.clear();
  });

  it('login_AcceptedKey_UsesSessionStorageAndNeverLocalStorage', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClientTesting()] });
    const result = firstValueFrom(TestBed.inject(AuthService).login(FAKE_KEY, ''));

    TestBed.inject(HttpTestingController).expectOne('/api/v1/admin/system').flush(SYSTEM);
    await result;

    expect(Object.values(window.sessionStorage)).toContain(FAKE_KEY);
    // eslint-disable-next-line no-restricted-syntax -- reading it is how the test proves it stays empty
    expect(Object.values(window.localStorage)).not.toContain(FAKE_KEY);
    expect(document.cookie).not.toContain(FAKE_KEY);
  });
});
