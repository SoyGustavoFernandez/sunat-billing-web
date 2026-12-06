import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { AdminVoidsApi } from '../../core/api/admin-voids.api';
import { Page } from '../../core/api/models/page.model';
import { VoidBatch, VoidFilters } from '../../core/api/models/void.model';
import { DocumentStatusComponent } from '../../shared/components/document-status/document-status.component';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { PagerComponent } from '../../shared/components/pager/pager.component';
import { TenantSelectComponent } from '../../shared/components/tenant-select/tenant-select.component';
import { VoidStatusComponent } from '../../shared/components/void-status/void-status.component';
import { CalendarDatePipe } from '../../shared/format/calendar-date.pipe';
import { LimaDateTimePipe } from '../../shared/format/lima-date-time.pipe';
import { DOCUMENT_TYPE_LABELS, ERROR_CATEGORY_LABELS } from '../../shared/labels/document-labels';
import {
  VOID_KINDS,
  VOID_KIND_LABELS,
  VOID_STATUSES,
  VOID_STATUS_LABELS,
} from '../../shared/labels/void-labels';
import { guidValue, oneOf, pageSizeValue, pageValue } from '../../shared/routing/query-values';
import { RemoteData } from '../../shared/state/remote-data';

@Component({
  selector: 'app-voids-page',
  imports: [
    RouterLink,
    CalendarDatePipe,
    LimaDateTimePipe,
    DocumentStatusComponent,
    LoadStateComponent,
    PagerComponent,
    TenantSelectComponent,
    VoidStatusComponent,
  ],
  templateUrl: './voids.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VoidsPage {
  private readonly api = inject(AdminVoidsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly kinds = VOID_KINDS;
  protected readonly kindLabels = VOID_KIND_LABELS;
  protected readonly statuses = VOID_STATUSES;
  protected readonly statusLabels = VOID_STATUS_LABELS;
  protected readonly typeLabels = DOCUMENT_TYPE_LABELS;
  protected readonly categoryLabels = ERROR_CATEGORY_LABELS;

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly query = computed<VoidFilters>(() => {
    const params = this.params();
    return {
      page: pageValue(params.get('page')),
      pageSize: pageSizeValue(params.get('pageSize')),
      tenantId: guidValue(params.get('tenantId')),
      status: oneOf(params.get('status'), VOID_STATUSES),
      kind: oneOf(params.get('kind'), VOID_KINDS),
    };
  });
  private readonly attempt = signal(0);

  protected readonly batches = new RemoteData<Page<VoidBatch>>();
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());

  constructor() {
    effect(() => {
      const query = this.query();
      this.attempt();
      untracked(() => {
        this.batches.load(this.api.list(query));
      });
    });
  }

  protected reload(): void {
    this.attempt.update((value) => value + 1);
  }

  protected toggle(id: string): void {
    this.expanded.update((current) => {
      const next = new Set(current);
      if (!next.delete(id)) {
        next.add(id);
      }

      return next;
    });
  }

  protected filter(name: 'tenantId' | 'status' | 'kind', value: string): void {
    this.navigate({ ...this.query(), [name]: value || undefined, page: 1 });
  }

  protected selected(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  protected goTo(page: number): void {
    this.navigate({ ...this.query(), page });
  }

  protected resize(pageSize: number): void {
    this.navigate({ ...this.query(), page: 1, pageSize });
  }

  private navigate(queryParams: Params): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams });
  }
}
