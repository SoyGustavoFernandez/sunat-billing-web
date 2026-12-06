import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { catchError, map, of } from 'rxjs';
import { AdminSystemApi } from '../../core/api/admin-system.api';
import { HealthApi } from '../../core/api/health.api';
import { AdminSystemInfo, isAdminSystemInfo } from '../../core/api/models/system.model';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError } from '../../core/errors/api-error';
import {
  HealthStatus,
  SERVICE_STATE_BADGES,
  SERVICE_STATE_LABELS,
  ServiceState,
} from '../../core/health/health-status.service';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { CalendarDatePipe } from '../../shared/format/calendar-date.pipe';
import { LimaDateTimePipe } from '../../shared/format/lima-date-time.pipe';
import { RemoteData } from '../../shared/state/remote-data';

@Component({
  selector: 'app-health-page',
  imports: [CalendarDatePipe, LimaDateTimePipe, LoadStateComponent],
  templateUrl: './health.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HealthPage implements OnInit {
  private readonly status = inject(HealthStatus);
  private readonly healthApi = inject(HealthApi);
  private readonly systemApi = inject(AdminSystemApi);
  private readonly auth = inject(AuthService);

  protected readonly labels = SERVICE_STATE_LABELS;
  protected readonly badges = SERVICE_STATE_BADGES;
  protected readonly ready = this.status.state;
  protected readonly live = signal<ServiceState>('checking');
  protected readonly system = new RemoteData<AdminSystemInfo>();
  protected readonly checkedAt = signal<string | null>(null);
  protected readonly apiLabel = computed(() => this.auth.apiBaseUrl() || 'mismo origen');
  protected readonly invalid = computed<ApiError | null>(() => {
    const info = this.system.value();
    return info !== null && !isAdminSystemInfo(info)
      ? new ApiError({ status: 200, code: 'Portal.Response.Invalid' })
      : null;
  });

  ngOnInit(): void {
    this.refresh();
  }

  protected refresh(): void {
    this.status.check().subscribe(() => {
      this.checkedAt.set(new Date().toISOString());
    });
    this.live.set('checking');
    this.healthApi
      .live()
      .pipe(
        map((report): ServiceState => (report.status === 'Healthy' ? 'healthy' : 'unhealthy')),
        catchError(() => of<ServiceState>('unreachable')),
      )
      .subscribe((state) => {
        this.live.set(state);
      });
    this.system.load(this.systemApi.getSystem());
  }
}
