import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { AdminWebhooksApi } from '../../core/api/admin-webhooks.api';
import { DeliveryQuery, Webhook, WebhookQuery } from '../../core/api/models/webhook.model';
import { TenantSelectComponent } from '../../shared/components/tenant-select/tenant-select.component';
import { LeaveCheck } from '../../shared/routing/leave.guard';
import { guidValue, oneOf, pageSizeValue, pageValue } from '../../shared/routing/query-values';
import { WebhookCreateComponent } from './webhook-create.component';
import { WebhookDeliveriesComponent } from './webhook-deliveries.component';
import { WebhookEndpointsComponent } from './webhook-endpoints.component';
import { DELIVERY_STATUSES, DELIVERY_STATUS_LABELS } from './webhook-events';

type Tab = 'endpoints' | 'deliveries';

const TABS: readonly { readonly id: Tab; readonly label: string }[] = [
  { id: 'endpoints', label: 'Endpoints' },
  { id: 'deliveries', label: 'Entregas' },
];

@Component({
  selector: 'app-webhooks-page',
  imports: [
    TenantSelectComponent,
    WebhookCreateComponent,
    WebhookDeliveriesComponent,
    WebhookEndpointsComponent,
  ],
  templateUrl: './webhooks.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WebhooksPage implements LeaveCheck {
  private readonly api = inject(AdminWebhooksApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly create = viewChild.required(WebhookCreateComponent);
  private readonly tabButtons = viewChildren<ElementRef<HTMLButtonElement>>('tabButton');

  protected readonly tabs = TABS;
  protected readonly statuses = DELIVERY_STATUSES;
  protected readonly statusLabels = DELIVERY_STATUS_LABELS;

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly tab = computed<Tab>(() =>
    this.params().get('tab') === 'deliveries' ? 'deliveries' : 'endpoints',
  );
  protected readonly tenantId = computed(() => guidValue(this.params().get('tenantId')));
  protected readonly endpointId = computed(() => guidValue(this.params().get('endpointId')));
  protected readonly status = computed(() => oneOf(this.params().get('status'), DELIVERY_STATUSES));
  private readonly page = computed(() => pageValue(this.params().get('page')));
  private readonly pageSize = computed(() => pageSizeValue(this.params().get('pageSize')));

  protected readonly endpointQuery = computed<WebhookQuery>(() => ({
    page: this.page(),
    pageSize: this.pageSize(),
    tenantId: this.tenantId(),
  }));
  protected readonly deliveryQuery = computed<DeliveryQuery>(() => ({
    ...this.endpointQuery(),
    endpointId: this.endpointId(),
    status: this.status(),
  }));

  protected readonly creating = signal(false);
  protected readonly version = signal(0);

  // Choices of the endpoint filter, only read while the deliveries are shown
  private readonly wanted = computed(() =>
    this.tab() === 'deliveries' ? `${this.tenantId() ?? ''}|${String(this.version())}` : null,
  );
  protected readonly endpoints = toSignal(
    toObservable(this.wanted).pipe(
      switchMap((key) =>
        key === null
          ? of<readonly Webhook[]>([])
          : this.api.list({ tenantId: this.tenantId(), pageSize: 100 }).pipe(
              map((list) => list.items),
              catchError(() => of<readonly Webhook[]>([])),
            ),
      ),
    ),
    { initialValue: [] as readonly Webhook[] },
  );

  canLeave(): boolean | Promise<boolean> {
    return this.create().canClose();
  }

  protected select(tab: Tab): void {
    this.navigate({ tab, tenantId: this.tenantId() });
  }

  protected moveTab(event: KeyboardEvent, index: number): void {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step === undefined) {
      return;
    }

    event.preventDefault();
    const next = (index + step + TABS.length) % TABS.length;
    this.tabButtons()[next]?.nativeElement.focus();
    this.select(TABS[next]?.id ?? 'endpoints');
  }

  protected filter(name: 'tenantId' | 'endpointId' | 'status', value: string): void {
    const filters = {
      tab: this.tab(),
      tenantId: this.tenantId(),
      endpointId: this.endpointId(),
      status: this.status(),
      pageSize: this.pageSize(),
      [name]: value || undefined,
    };
    // An endpoint belongs to one company, changing it drops the endpoint
    this.navigate(name === 'tenantId' ? { ...filters, endpointId: undefined } : filters);
  }

  protected selected(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  protected goTo(page: number): void {
    this.navigate({ ...this.deliveryQuery(), tab: this.tab(), page });
  }

  protected resize(pageSize: number): void {
    this.navigate({ ...this.deliveryQuery(), tab: this.tab(), page: 1, pageSize });
  }

  protected afterCreated(): void {
    this.version.update((value) => value + 1);
  }

  private navigate(queryParams: Params): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams });
  }
}
