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
import { AdminDocumentsApi } from '../../core/api/admin-documents.api';
import { DocumentListItem } from '../../core/api/models/document.model';
import { Page } from '../../core/api/models/page.model';
import { DocumentStatusComponent } from '../../shared/components/document-status/document-status.component';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { PagerComponent } from '../../shared/components/pager/pager.component';
import { TenantSelectComponent } from '../../shared/components/tenant-select/tenant-select.component';
import { AmountPipe } from '../../shared/format/amount.pipe';
import { CalendarDatePipe } from '../../shared/format/calendar-date.pipe';
import { LimaDateTimePipe } from '../../shared/format/lima-date-time.pipe';
import {
  DOCUMENT_STATUS_FILTERS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS,
  customerDocumentLabel,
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

@Component({
  selector: 'app-documents-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AmountPipe,
    CalendarDatePipe,
    LimaDateTimePipe,
    DocumentStatusComponent,
    LoadStateComponent,
    PagerComponent,
    TenantSelectComponent,
  ],
  templateUrl: './documents.page.html',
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
  protected readonly customerLabel = customerDocumentLabel;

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
  }

  protected submit(): void {
    const { customerDoc, search, ...filters } = this.form.getRawValue();
    const problem = documentFilterProblem(filters);
    this.problem.set(problem);
    if (problem === '') {
      this.apply(filters, { customerDoc: customerDoc.trim(), search: search.trim() });
    }
  }

  protected clear(): void {
    this.form.reset();
    this.tenantId.set('');
    this.problem.set('');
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
