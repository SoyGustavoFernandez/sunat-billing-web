import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription, finalize, forkJoin } from 'rxjs';
import { AdminDocumentsApi } from '../../core/api/admin-documents.api';
import { AdminSystemApi } from '../../core/api/admin-system.api';
import { DocumentListItem } from '../../core/api/models/document.model';
import { ApiError } from '../../core/errors/api-error';
import { NotificationService } from '../../core/notifications/notification.service';
import { CertificateBadgeComponent } from '../../shared/components/certificate-badge/certificate-badge.component';
import { DocumentStatusComponent } from '../../shared/components/document-status/document-status.component';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { AmountPipe } from '../../shared/format/amount.pipe';
import { CalendarDatePipe } from '../../shared/format/calendar-date.pipe';
import { LimaDateTimePipe } from '../../shared/format/lima-date-time.pipe';
import { DOCUMENT_TYPE_LABELS, ERROR_CATEGORY_LABELS } from '../../shared/labels/document-labels';
import { asApiError } from '../../shared/state/as-api-error';
import { autoRefreshTicks } from '../../shared/state/auto-refresh-ticks';
import { DashboardData } from './dashboard-data';
import { dashboardKpis } from './dashboard-kpis';

export const REFRESH_OPTIONS: readonly number[] = [0, 30, 60];

@Component({
  selector: 'app-dashboard-page',
  imports: [
    RouterLink,
    AmountPipe,
    CalendarDatePipe,
    LimaDateTimePipe,
    CertificateBadgeComponent,
    DocumentStatusComponent,
    LoadStateComponent,
  ],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage implements OnInit {
  private readonly systemApi = inject(AdminSystemApi);
  private readonly documentsApi = inject(AdminDocumentsApi);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly refreshOptions = REFRESH_OPTIONS;
  protected readonly typeLabels = DOCUMENT_TYPE_LABELS;
  protected readonly categoryLabels = ERROR_CATEGORY_LABELS;

  protected readonly every = signal(0);
  protected readonly data = signal<DashboardData | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly retrying = signal<string | null>(null);
  protected readonly kpis = computed(() => {
    const data = this.data();
    return data === null ? [] : dashboardKpis(data.overview);
  });

  private request: Subscription | null = null;
  // Automatic refreshes stay quiet while the Retry-After window of the API lasts
  private blockedUntil = 0;

  constructor() {
    autoRefreshTicks(toObservable(this.every), inject(DOCUMENT))
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (Date.now() >= this.blockedUntil) {
          this.refresh();
        }
      });
  }

  ngOnInit(): void {
    this.refresh();
  }

  /** Never overlaps: a request in flight is kept unless the refresh is forced. */
  protected refresh(force = false): void {
    if (this.loading() && !force) {
      return;
    }

    this.request?.unsubscribe();
    this.loading.set(true);
    this.request = forkJoin({
      overview: this.systemApi.getOverview(),
      recent: this.documentsApi.list({ pageSize: 10 }),
      failed: this.documentsApi.list({ status: 'Error', pageSize: 10 }),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.data.set(data);
          this.error.set(null);
          this.loading.set(false);
        },
        error: (failure: unknown) => {
          // The last figures stay on screen, the banner says they could not be refreshed
          const error = asApiError(failure);
          this.blockedUntil = Date.now() + (error.retryAfterSeconds ?? 0) * 1000;
          this.error.set(error);
          this.loading.set(false);
        },
      });
  }

  protected changeInterval(event: Event): void {
    const seconds = Number((event.target as HTMLSelectElement).value);
    this.every.set(REFRESH_OPTIONS.includes(seconds) ? seconds : 0);
  }

  protected retry(document: DocumentListItem): void {
    if (this.retrying() !== null) {
      return;
    }

    this.retrying.set(document.id);
    this.documentsApi
      .retry(document.id)
      .pipe(
        finalize(() => {
          this.retrying.set(null);
        }),
      )
      .subscribe({
        next: () => {
          this.notifications.success(`${document.fullNumber} volvió a la cola de envío.`);
          this.refreshAfterWrite();
        },
        error: (failure: unknown) => {
          // Server and network failures are already announced by the interceptor
          const error = asApiError(failure);
          if (error.kind === 'client') {
            this.notifications.error(`${document.fullNumber}: ${error.message}`);
            this.refreshAfterWrite();
          }
        },
      });
  }

  private refreshAfterWrite(): void {
    if (!this.destroyRef.destroyed) {
      this.refresh(true);
    }
  }
}
