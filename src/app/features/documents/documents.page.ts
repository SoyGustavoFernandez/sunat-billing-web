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
import { ActivatedRoute, Params, Router } from '@angular/router';
import { AdminDocumentsApi } from '../../core/api/admin-documents.api';
import { DocumentListItem, DocumentStatusFilter } from '../../core/api/models/document.model';
import { Page } from '../../core/api/models/page.model';
import { DocumentTableComponent } from '../../shared/components/document-table/document-table.component';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { PagerComponent } from '../../shared/components/pager/pager.component';
import { TenantSelectComponent } from '../../shared/components/tenant-select/tenant-select.component';
import {
  DOCUMENT_STATUS_FILTERS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS,
} from '../../shared/labels/document-labels';
import { filterFingerprint, mapFingerprint } from '../../shared/routing/filter-fingerprint';
import { FilterMemory } from '../../shared/services/filter-memory.service';
import { RemoteData } from '../../shared/state/remote-data';
import {
  DocumentFilterForm,
  documentFilterProblem,
  documentQueryParams,
  readDocumentQuery,
} from './document-query';

interface TextFilters {
  readonly customerDoc: string;
  readonly search: string;
}

type FilterPanel = 'dates' | 'more';

// The statuses people look for every day, the others stay in the full filter
const STATUS_TABS: readonly { value: DocumentStatusFilter | ''; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'Accepted', label: 'Aceptados' },
  { value: 'Observed', label: 'Observados' },
  { value: 'Rejected', label: 'Rechazados' },
  { value: 'Error', label: 'Con error' },
  { value: 'Voided', label: 'Anulados' },
];

@Component({
  selector: 'app-documents-page',
  imports: [
    ReactiveFormsModule,
    DocumentTableComponent,
    LoadStateComponent,
    PagerComponent,
    TenantSelectComponent,
  ],
  templateUrl: './documents.page.html',
  styleUrl: './documents.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentsPage {
  private readonly api = inject(AdminDocumentsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly memory = inject(FilterMemory);

  protected readonly types = DOCUMENT_TYPES;
  protected readonly typeLabels = DOCUMENT_TYPE_LABELS;
  protected readonly statuses = DOCUMENT_STATUS_FILTERS;
  protected readonly statusLabels = DOCUMENT_STATUS_LABELS;
  protected readonly statusTabs = STATUS_TABS;

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly query = computed(() => readDocumentQuery(this.params()));
  // Customer data typed by the person, kept out of the address bar
  // The texts come back only when the address filters are the ones they were typed with,
  // so a KPI link forgets them while Back and the plain link keep them
  private readonly text = signal<TextFilters>(this.recalledText());
  private readonly attempt = signal(0);

  protected readonly documents = new RemoteData<Page<DocumentListItem>>();
  protected readonly problem = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    tenantId: [''],
    documentType: [''],
    status: [''],
    series: ['', Validators.maxLength(4)],
    number: [''],
    fromDate: [''],
    toDate: [''],
    customerDoc: ['', Validators.maxLength(15)],
    search: ['', Validators.maxLength(100)],
  });
  protected readonly tenantId = signal('');
  protected readonly panel = signal<FilterPanel | null>(null);
  protected readonly dateCount = computed(
    () => [this.query().fromDate, this.query().toDate].filter(Boolean).length,
  );
  // A status with its own tab is already visible there
  protected readonly moreCount = computed(() => {
    const { documentType, status, series, number } = this.query();
    const hiddenStatus = STATUS_TABS.some((tab) => tab.value === status) ? undefined : status;
    return [documentType, hiddenStatus, series, number, this.text().customerDoc].filter(Boolean)
      .length;
  });
  protected readonly filtered = computed(
    () =>
      this.dateCount() + this.moreCount() > 0 ||
      [this.query().tenantId, this.query().status, this.text().search].some(Boolean),
  );

  constructor() {
    effect(() => {
      const query = this.query();
      untracked(() => {
        this.syncForm();
        this.tenantId.set(query.tenantId ?? '');
      });
    });
    effect(() => {
      const filters = { ...this.query(), ...this.text() };
      this.attempt();
      untracked(() => {
        this.documents.load(this.api.list(filters));
      });
    });
  }

  private recalledText(): TextFilters {
    this.memory.reconcile('documents', mapFingerprint(this.params()));
    return {
      customerDoc: this.memory.recall('documents.customerDoc'),
      search: this.memory.recall('documents.search'),
    };
  }

  protected reload(): void {
    this.attempt.update((value) => value + 1);
  }

  protected pickTenant(tenantId: string): void {
    this.tenantId.set(tenantId);
    this.form.controls.tenantId.setValue(tenantId);
    this.submit(this.panel());
  }

  protected pickStatus(status: DocumentStatusFilter | ''): void {
    this.form.controls.status.setValue(status);
    this.submit();
  }

  protected togglePanel(panel: FilterPanel): void {
    this.panel.update((current) => (current === panel ? null : panel));
  }

  protected submit(panelAfter: FilterPanel | null = null): void {
    const { customerDoc, search, ...filters } = this.form.getRawValue();
    const problem = documentFilterProblem(filters);
    this.problem.set(problem);
    if (problem === '') {
      this.panel.set(panelAfter);
      this.apply(filters, { customerDoc: customerDoc.trim(), search: search.trim() });
    }
  }

  protected clear(): void {
    this.form.reset();
    this.tenantId.set('');
    this.problem.set('');
    this.panel.set(null);
    this.apply(this.form.getRawValue(), { customerDoc: '', search: '' });
  }

  protected goTo(page: number): void {
    void this.navigate({ ...this.currentParams(), page });
  }

  protected resize(pageSize: number): void {
    void this.navigate({ ...this.currentParams(), page: 1, pageSize });
  }

  private apply(filters: DocumentFilterForm, text: TextFilters): void {
    const pageSize = this.query().pageSize ?? 20;
    const { tenantId, documentType, status, series, number, fromDate, toDate } = filters;
    const urlFilters = { tenantId, documentType, status, series, number, fromDate, toDate };
    // The text filters change once the address did, so that a single search is sent
    const queryParams = documentQueryParams(urlFilters, pageSize);
    void this.navigate(queryParams).then(() => {
      this.memory.reconcile('documents', filterFingerprint(queryParams));
      this.memory.remember('documents.customerDoc', text.customerDoc);
      this.memory.remember('documents.search', text.search);
      this.text.set(text);
      this.reload();
    });
  }

  private syncForm(): void {
    const query = this.query();
    this.form.setValue({
      tenantId: query.tenantId ?? '',
      documentType: query.documentType ?? '',
      status: query.status ?? '',
      series: query.series ?? '',
      number: query.number === undefined ? '' : String(query.number),
      fromDate: query.fromDate ?? '',
      toDate: query.toDate ?? '',
      ...this.text(),
    });
  }

  private currentParams(): Params {
    return Object.fromEntries(this.params().keys.map((key) => [key, this.params().get(key)]));
  }

  private navigate(queryParams: Params): Promise<boolean> {
    return this.router.navigate([], { relativeTo: this.route, queryParams });
  }
}
