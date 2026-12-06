import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, defer, map, tap, throwError } from 'rxjs';
import { AdminSystemInfo, isAdminSystemInfo } from '../api/models/system.model';
import { normalizeApiBaseUrl } from '../config/api-base-url';
import { ApiError } from '../errors/api-error';
import { BrowserNavigation, LogoutReason } from '../platform/browser-navigation.service';
import { PLATFORM_KEY_HEADER } from './api-target';
import { SKIP_ERROR_HANDLING } from './http-context.tokens';
import { API_BASE_URL_ENTRY, PLATFORM_KEY_ENTRY, SESSION_STORE } from './session-storage.token';

interface Session {
  readonly apiBaseUrl: string;
  readonly platformKey: string;
}

// Header values are limited to visible ASCII, anything else is a typing or pasting mistake
const HEADER_SAFE = /^[\x21-\x7e]+$/;

/** Platform session of the current tab. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly store = inject(SESSION_STORE);
  private readonly navigation = inject(BrowserNavigation);

  private readonly session = signal<Session | null>(this.restore());
  private readonly systemInfo = signal<AdminSystemInfo | null>(null);

  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly apiBaseUrl = computed(() => this.session()?.apiBaseUrl ?? '');
  readonly system = this.systemInfo.asReadonly();

  /** Only for the interceptor: never render, log or copy this value anywhere else. */
  platformKey(): string | null {
    return this.session()?.platformKey ?? null;
  }

  /** Opens the session only after the API accepts the key. */
  login(platformKey: string, apiBaseUrl: string): Observable<AdminSystemInfo> {
    return defer(() => {
      const key = platformKey.trim();
      const baseUrl = normalizeApiBaseUrl(apiBaseUrl);
      if (baseUrl === null) {
        return throwError(() => new ApiError({ status: 0, code: 'Portal.ApiUrl.Invalid' }));
      }

      if (!HEADER_SAFE.test(key)) {
        return throwError(() => new ApiError({ status: 0, code: 'Portal.PlatformKey.Malformed' }));
      }

      return this.http
        .get<unknown>(`${baseUrl}/api/v1/admin/system`, {
          headers: { [PLATFORM_KEY_HEADER]: key },
          redirect: 'error',
          context: new HttpContext().set(SKIP_ERROR_HANDLING, true),
        })
        .pipe(
          map((body) => {
            if (!isAdminSystemInfo(body)) {
              throw new ApiError({ status: 200, code: 'Portal.Response.Invalid' });
            }

            return body;
          }),
          tap((info) => {
            this.open({ apiBaseUrl: baseUrl, platformKey: key }, info);
          }),
        );
    });
  }

  setSystem(info: AdminSystemInfo): void {
    this.systemInfo.set(info);
  }

  /** Forgets the key and reloads the application so that no data survives in memory. */
  logout(reason: LogoutReason = 'user'): void {
    this.store.removeItem(API_BASE_URL_ENTRY);
    this.store.removeItem(PLATFORM_KEY_ENTRY);
    this.session.set(null);
    this.systemInfo.set(null);
    this.navigation.reloadAtLogin(reason);
  }

  private open(session: Session, info: AdminSystemInfo): void {
    this.store.setItem(API_BASE_URL_ENTRY, session.apiBaseUrl);
    this.store.setItem(PLATFORM_KEY_ENTRY, session.platformKey);
    this.session.set(session);
    this.systemInfo.set(info);
  }

  private restore(): Session | null {
    const platformKey = this.store.getItem(PLATFORM_KEY_ENTRY);
    const apiBaseUrl = normalizeApiBaseUrl(this.store.getItem(API_BASE_URL_ENTRY) ?? '');
    if (platformKey === null || !HEADER_SAFE.test(platformKey) || apiBaseUrl === null) {
      return null;
    }

    return { apiBaseUrl, platformKey };
  }
}
