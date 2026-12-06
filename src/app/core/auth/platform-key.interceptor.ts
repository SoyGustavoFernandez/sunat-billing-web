import { HttpInterceptorFn } from '@angular/common/http';
import { DOCUMENT, inject } from '@angular/core';
import { PLATFORM_KEY_HEADER, requiresPlatformKey } from './api-target';
import { AuthService } from './auth.service';

/** Adds the platform key only to platform routes of the configured API, and never follows redirects with it. */
export const platformKeyInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const documentUrl = inject(DOCUMENT).baseURI;
  const platformKey = auth.platformKey();

  // The login request already carries the candidate key, which must not be overwritten
  if (
    platformKey === null ||
    request.headers.has(PLATFORM_KEY_HEADER) ||
    !requiresPlatformKey(request.method, request.url, auth.apiBaseUrl(), documentUrl)
  ) {
    return next(request);
  }

  return next(
    request.clone({ setHeaders: { [PLATFORM_KEY_HEADER]: platformKey }, redirect: 'error' }),
  );
};
