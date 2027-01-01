import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { HealthApi } from '../api/health.api';

export type ServiceState = 'checking' | 'healthy' | 'unhealthy' | 'unreachable';

export const SERVICE_STATE_LABELS: Readonly<Record<ServiceState, string>> = {
  checking: 'Comprobando',
  healthy: 'Operativa',
  unhealthy: 'Con fallos',
  unreachable: 'Sin respuesta',
};

export const SERVICE_STATE_BADGES: Readonly<Record<ServiceState, string>> = {
  checking: 'badge--neutral',
  healthy: 'badge--success',
  unhealthy: 'badge--critical',
  unreachable: 'badge--critical',
};

/** Last known answer of /health/live, which never queries the database so it can pause while idle. */
@Injectable({ providedIn: 'root' })
export class HealthStatus {
  private readonly api = inject(HealthApi);
  private readonly current = signal<ServiceState>('checking');

  readonly state = this.current.asReadonly();

  check(): Observable<ServiceState> {
    return this.api.live().pipe(
      map((report): ServiceState => (report.status === 'Healthy' ? 'healthy' : 'unhealthy')),
      catchError(() => of<ServiceState>('unreachable')),
      tap((state) => {
        this.current.set(state);
      }),
    );
  }
}
