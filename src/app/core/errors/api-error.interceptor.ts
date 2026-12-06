import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { DOCUMENT, inject } from '@angular/core';
import { catchError, from, mergeMap, throwError } from 'rxjs';
import { protectedRouteOf, requiresPlatformKey } from '../auth/api-target';
import { AuthService } from '../auth/auth.service';
import { SKIP_ERROR_HANDLING } from '../auth/http-context.tokens';
import { NotificationService } from '../notifications/notification.service';
import { ApiError } from './api-error';
import { RateLimitService } from './rate-limit.service';
import { toApiError } from './to-api-error';

const DEFAULT_RETRY_SECONDS = 60;

// Registration has its own limit, so it is blocked apart from the admin routes
function rateLimitBucket(request: HttpRequest<unknown>, documentUrl: string): string | null {
  const url = new URL(request.url, documentUrl);
  const route = protectedRouteOf(request.method, url.pathname);
  return route === null ? null : `${url.origin}|${route}`;
}

/** Converts failures into ApiError and applies the global reactions to 401, 403, 429, 5xx and network errors. */
export const apiErrorInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const notifications = inject(NotificationService);
  const rateLimit = inject(RateLimitService);
  const documentUrl = inject(DOCUMENT).baseURI;
  const silent = request.context.get(SKIP_ERROR_HANDLING);
  const bucket = rateLimitBucket(request, documentUrl);

  const blockedFor = bucket === null ? 0 : rateLimit.remainingSeconds(bucket);
  if (blockedFor > 0) {
    const blocked = new ApiError({
      status: 429,
      code: 'Request.RateLimited',
      retryAfterSeconds: blockedFor,
    });
    return throwError(() => blocked);
  }

  const react = (error: ApiError): void => {
    if (error.kind === 'unauthorized') {
      const keyRejected =
        error.code === 'Auth.PlatformKey.Invalid' &&
        auth.isAuthenticated() &&
        requiresPlatformKey(request.method, request.url, auth.apiBaseUrl(), documentUrl);
      if (keyRejected) {
        auth.logout('invalid-key');
        return;
      }

      notifications.error(error.message);
    } else if (error.kind === 'rate-limited') {
      notifications.warning(error.message);
    } else if (error.kind === 'server') {
      const trace = error.traceId === null ? '' : ` (referencia ${error.traceId})`;
      notifications.error(`${error.message}${trace}`);
    } else if (error.kind === 'forbidden' || error.kind === 'network') {
      notifications.error(error.message);
    }
  };

  return next(request).pipe(
    catchError((failure: unknown) =>
      from(toApiError(failure)).pipe(
        mergeMap((error) => {
          if (error.status === 429 && bucket !== null) {
            rateLimit.block(bucket, error.retryAfterSeconds ?? DEFAULT_RETRY_SECONDS);
          }

          if (!silent) {
            react(error);
          }

          return throwError(() => error);
        }),
      ),
    ),
  );
};
