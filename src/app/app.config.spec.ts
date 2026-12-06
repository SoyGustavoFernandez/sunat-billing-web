import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { captureError } from '../testing/capture-error';
import { MemoryStorage } from '../testing/memory-storage';
import { FAKE_KEY } from '../testing/portal-testbed';
import { appConfig } from './app.config';
import {
  API_BASE_URL_ENTRY,
  PLATFORM_KEY_ENTRY,
  SESSION_STORE,
} from './core/auth/session-storage.token';
import { NotificationService } from './core/notifications/notification.service';
import { BrowserNavigation } from './core/platform/browser-navigation.service';

// The real providers of the application, only the network, the storage and the reload are replaced
describe('appConfig', () => {
  function setup() {
    const store = new MemoryStorage();
    store.setItem(API_BASE_URL_ENTRY, '');
    store.setItem(PLATFORM_KEY_ENTRY, FAKE_KEY);
    const navigation = { reloadAtLogin: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        provideHttpClientTesting(),
        { provide: SESSION_STORE, useValue: store },
        { provide: BrowserNavigation, useValue: navigation },
      ],
    });

    return {
      navigation,
      client: TestBed.inject(HttpClient),
      http: TestBed.inject(HttpTestingController),
    };
  }

  it('providers_AdminRequest_CarriesThePlatformKey', () => {
    const { client, http } = setup();

    client.get('/api/v1/admin/system').subscribe();

    const { request } = http.expectOne('/api/v1/admin/system');
    expect(request.headers.get('X-Platform-Key')).toBe(FAKE_KEY);
  });

  it('providers_ServerFailure_BecomesAnApiErrorWithNotification', async () => {
    const { client, http } = setup();
    const failure = captureError(client.get('/api/v1/admin/overview'));

    http.expectOne('/api/v1/admin/overview').flush({}, { status: 500, statusText: 'Server Error' });

    expect((await failure).status).toBe(500);
    expect(TestBed.inject(NotificationService).notifications()).toHaveLength(1);
  });

  it('providers_RejectedKey_ClosesTheSession', async () => {
    const { client, http, navigation } = setup();
    const failure = captureError(client.get('/api/v1/admin/system'));

    http
      .expectOne('/api/v1/admin/system')
      .flush({ code: 'Auth.PlatformKey.Invalid' }, { status: 401, statusText: 'Unauthorized' });
    await failure;

    expect(navigation.reloadAtLogin).toHaveBeenCalledWith('invalid-key');
  });
});
