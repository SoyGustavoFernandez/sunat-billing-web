import { InjectionToken } from '@angular/core';

/** Per tab storage, the only place where the session may live: never use persistent storage. */
export const SESSION_STORE = new InjectionToken<Storage>('SESSION_STORE', {
  providedIn: 'root',
  factory: () => window.sessionStorage,
});

export const API_BASE_URL_ENTRY = 'sbw.apiBaseUrl';
export const PLATFORM_KEY_ENTRY = 'sbw.platformKey';
