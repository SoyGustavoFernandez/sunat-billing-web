import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, throwError } from 'rxjs';
import { SKIP_ERROR_HANDLING } from '../auth/http-context.tokens';
import { ApiError } from '../errors/api-error';
import { ApiUrl } from './api-url.service';
import { HealthReport } from './models/health.model';

/** Anonymous health checks, the caller renders failures so they raise no notifications. */
@Injectable({ providedIn: 'root' })
export class HealthApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(ApiUrl);

  /** Readiness, includes the database. */
  ready(): Observable<HealthReport> {
    return this.check(this.url.of`/health`);
  }

  /** Liveness of the process only. */
  live(): Observable<HealthReport> {
    return this.check(this.url.of`/health/live`);
  }

  private check(url: string): Observable<HealthReport> {
    return this.http
      .get<Partial<HealthReport>>(url, {
        context: new HttpContext().set(SKIP_ERROR_HANDLING, true),
      })
      .pipe(
        map((report) => {
          if (report.status !== 'Healthy' && report.status !== 'Unhealthy') {
            throw new ApiError({ status: 200, code: 'Portal.Response.Invalid' });
          }

          return { status: report.status };
        }),
        // A 503 is a valid report, not a failure of the call
        catchError((error: unknown) =>
          error instanceof ApiError && error.status === 503
            ? of<HealthReport>({ status: 'Unhealthy' })
            : throwError(() => error),
        ),
      );
  }
}
