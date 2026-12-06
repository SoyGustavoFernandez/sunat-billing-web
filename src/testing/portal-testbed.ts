import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Routes, provideRouter } from '@angular/router';
import { platformKeyInterceptor } from '../app/core/auth/platform-key.interceptor';
import {
  API_BASE_URL_ENTRY,
  PLATFORM_KEY_ENTRY,
  SESSION_STORE,
} from '../app/core/auth/session-storage.token';
import { apiErrorInterceptor } from '../app/core/errors/api-error.interceptor';
import { BrowserNavigation } from '../app/core/platform/browser-navigation.service';
import { MemoryStorage } from './memory-storage';

// Obviously fictitious value, no real key may ever appear in a test
export const FAKE_KEY = 'fake-platform-key-not-real';

export interface PortalTestOptions {
  // Base URL of an already open session, leave undefined to start signed out
  readonly session?: string;
  readonly routes?: Routes;
}

/** TestBed with the real interceptors, a fake backend and an isolated session storage. */
export function setupPortalTestBed(options: PortalTestOptions = {}) {
  const store = new MemoryStorage();
  if (options.session !== undefined) {
    store.setItem(API_BASE_URL_ENTRY, options.session);
    store.setItem(PLATFORM_KEY_ENTRY, FAKE_KEY);
  }

  const navigation = { reloadAtLogin: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(options.routes ?? []),
      provideHttpClient(withInterceptors([apiErrorInterceptor, platformKeyInterceptor])),
      provideHttpClientTesting(),
      { provide: SESSION_STORE, useValue: store },
      { provide: BrowserNavigation, useValue: navigation },
    ],
  });

  return { store, navigation, http: TestBed.inject(HttpTestingController) };
}
