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
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { AdminTenantsApi } from '../../core/api/admin-tenants.api';
import { Page } from '../../core/api/models/page.model';
import { TenantListItem } from '../../core/api/models/tenant.model';
import { CertificateBadgeComponent } from '../../shared/components/certificate-badge/certificate-badge.component';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { PagerComponent } from '../../shared/components/pager/pager.component';
import { LimaDateTimePipe } from '../../shared/format/lima-date-time.pipe';
import { pageSizeValue, pageValue } from '../../shared/routing/query-values';
import { mapFingerprint } from '../../shared/routing/filter-fingerprint';
import { FilterMemory } from '../../shared/services/filter-memory.service';
import { RemoteData } from '../../shared/state/remote-data';

@Component({
  selector: 'app-tenants-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CertificateBadgeComponent,
    LimaDateTimePipe,
    LoadStateComponent,
    PagerComponent,
  ],
  templateUrl: './tenants.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantsPage {
  private readonly api = inject(AdminTenantsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly memory = inject(FilterMemory);

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly page = computed(() => pageValue(this.params().get('page')));
  protected readonly pageSize = computed(() => pageSizeValue(this.params().get('pageSize')));
  protected readonly search = signal(this.recalledSearch());
  private readonly attempt = signal(0);

  protected readonly tenants = new RemoteData<Page<TenantListItem>>();
  protected readonly form = inject(NonNullableFormBuilder).group({
    search: [this.search(), Validators.maxLength(100)],
  });

  constructor() {
    effect(() => {
      const query = { page: this.page(), pageSize: this.pageSize(), search: this.search() };
      this.attempt();
      untracked(() => {
        this.tenants.load(this.api.list(query));
      });
    });
  }

  private recalledSearch(): string {
    this.memory.reconcile('tenants', mapFingerprint(this.params()));
    return this.memory.recall('tenants.search');
  }

  protected reload(): void {
    this.attempt.update((value) => value + 1);
  }

  protected submit(): void {
    if (this.form.valid) {
      this.apply(this.form.getRawValue().search.trim());
    }
  }

  protected clear(): void {
    this.form.reset({ search: '' });
    this.apply('');
  }

  protected goTo(page: number): void {
    void this.navigate({ page, pageSize: this.pageSize() });
  }

  protected resize(pageSize: number): void {
    void this.navigate({ page: 1, pageSize });
  }

  private apply(search: string): void {
    void this.navigate({ page: 1, pageSize: this.pageSize() }).then(() => {
      this.memory.remember('tenants.search', search);
      this.search.set(search);
      this.reload();
    });
  }

  private navigate(queryParams: Params): Promise<boolean> {
    return this.router.navigate([], { relativeTo: this.route, queryParams });
  }
}
