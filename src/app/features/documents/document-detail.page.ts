import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, finalize } from 'rxjs';
import { AdminDocumentsApi } from '../../core/api/admin-documents.api';
import { FileDownload } from '../../core/api/file-download';
import { DocumentDetail } from '../../core/api/models/document.model';
import { NotificationService } from '../../core/notifications/notification.service';
import { DocumentStatusComponent } from '../../shared/components/document-status/document-status.component';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { VoidStatusComponent } from '../../shared/components/void-status/void-status.component';
import { AmountPipe } from '../../shared/format/amount.pipe';
import { CalendarDatePipe } from '../../shared/format/calendar-date.pipe';
import { LimaDateTimePipe } from '../../shared/format/lima-date-time.pipe';
import {
  DOCUMENT_TYPE_LABELS,
  ERROR_CATEGORY_LABELS,
  TAX_TYPE_LABELS,
  customerDocumentLabel,
} from '../../shared/labels/document-labels';
import { VOID_KIND_LABELS } from '../../shared/labels/void-labels';
import { isGuid } from '../../shared/routing/query-values';
import { FileSaver } from '../../shared/services/file-saver.service';
import { asApiError } from '../../shared/state/as-api-error';
import { RemoteData } from '../../shared/state/remote-data';
import { PdfViewerComponent } from './pdf-viewer.component';

const OPERATION_LABELS: Readonly<Record<string, string>> = {
  sendBill: 'Envío a SUNAT',
  adminRetry: 'Reintento pedido desde el portal',
};

// Results of an attempt: the kinds of SUNAT reply plus the requeue the portal asks for
const OUTCOME_LABELS: Readonly<Record<string, string>> = {
  Cdr: 'CDR recibido',
  Ticket: 'Ticket recibido',
  Processing: 'SUNAT sigue procesando',
  Fault: 'SUNAT respondió con una falla',
  Unreachable: 'Sin respuesta de SUNAT, resultado desconocido',
  Requeued: 'Reencolado desde el portal',
};

@Component({
  selector: 'app-document-detail-page',
  imports: [
    RouterLink,
    AmountPipe,
    CalendarDatePipe,
    LimaDateTimePipe,
    DocumentStatusComponent,
    LoadStateComponent,
    PdfViewerComponent,
    VoidStatusComponent,
  ],
  templateUrl: './document-detail.page.html',
  styleUrl: './document-detail.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentDetailPage {
  private readonly api = inject(AdminDocumentsApi);
  private readonly saver = inject(FileSaver);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  // Route parameter
  readonly id = input.required<string>();

  protected readonly typeLabels = DOCUMENT_TYPE_LABELS;
  protected readonly taxLabels = TAX_TYPE_LABELS;
  protected readonly categoryLabels = ERROR_CATEGORY_LABELS;
  protected readonly voidKindLabels = VOID_KIND_LABELS;
  protected readonly operationLabels = OPERATION_LABELS;
  protected readonly outcomeLabels = OUTCOME_LABELS;
  protected readonly customerLabel = customerDocumentLabel;

  protected readonly validId = computed(() => isGuid(this.id()));
  protected readonly document = new RemoteData<DocumentDetail>();
  protected readonly retrying = signal(false);
  protected readonly downloading = signal<'xml' | 'cdr' | null>(null);

  constructor() {
    effect(() => {
      this.id();
      untracked(() => {
        this.document.clear();
        this.reload();
      });
    });
  }

  protected reload(): void {
    if (this.validId()) {
      this.document.load(this.api.get(this.id()));
    }
  }

  protected downloadXml(): void {
    this.download('xml', this.api.downloadXml(this.id()));
  }

  protected downloadCdr(): void {
    this.download('cdr', this.api.downloadCdr(this.id()));
  }

  protected retry(): void {
    if (this.retrying()) {
      return;
    }

    this.retrying.set(true);
    this.api
      .retry(this.id())
      .pipe(
        finalize(() => {
          this.retrying.set(false);
        }),
      )
      .subscribe({
        next: () => {
          this.notifications.success('El comprobante volvió a la cola de envío.');
          this.reloadIfAlive();
        },
        error: (failure: unknown) => {
          this.report(failure);
          this.reloadIfAlive();
        },
      });
  }

  private download(kind: 'xml' | 'cdr', request: Observable<FileDownload>): void {
    this.downloading.set(kind);
    request
      .pipe(
        finalize(() => {
          this.downloading.set(null);
        }),
      )
      .subscribe({
        next: (file) => {
          this.saver.save(file);
        },
        error: (failure: unknown) => {
          this.report(failure);
        },
      });
  }

  // Server and network failures are already announced by the interceptor
  private report(failure: unknown): void {
    const error = asApiError(failure);
    if (error.kind === 'client') {
      this.notifications.error(error.message);
    }
  }

  private reloadIfAlive(): void {
    if (!this.destroyRef.destroyed) {
      this.reload();
    }
  }
}
