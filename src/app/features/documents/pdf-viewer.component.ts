import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';
import { AdminDocumentsApi } from '../../core/api/admin-documents.api';
import { FileDownload } from '../../core/api/file-download';
import { PdfFormat } from '../../core/api/models/document.model';
import { ApiError } from '../../core/errors/api-error';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { FileSaver } from '../../shared/services/file-saver.service';
import { ObjectUrls } from '../../shared/services/object-urls.service';
import { asApiError } from '../../shared/state/as-api-error';

export const PDF_FORMATS: readonly { readonly value: PdfFormat; readonly label: string }[] = [
  { value: 'a4', label: 'A4' },
  { value: 'ticket80', label: 'Ticket 80 mm' },
  { value: 'ticket58', label: 'Ticket 58 mm' },
];

/** Embedded PDF of a document, the blob URL is released whenever it stops being shown. */
@Component({
  selector: 'app-pdf-viewer',
  imports: [LoadStateComponent],
  templateUrl: './pdf-viewer.component.html',
  styleUrl: './pdf-viewer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfViewerComponent {
  private readonly api = inject(AdminDocumentsApi);
  private readonly urls = inject(ObjectUrls);
  private readonly saver = inject(FileSaver);
  private readonly sanitizer = inject(DomSanitizer);

  readonly documentId = input.required<string>();
  readonly name = input.required<string>();

  protected readonly formats = PDF_FORMATS;
  protected readonly format = signal<PdfFormat>('a4');
  protected readonly loading = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly file = signal<FileDownload | null>(null);
  protected readonly source = signal<SafeResourceUrl | null>(null);
  // Some mobile browsers cannot show a PDF inside the page
  protected readonly canEmbed = inject(DOCUMENT).defaultView?.navigator.pdfViewerEnabled !== false;

  private readonly attempt = signal(0);
  private objectUrl: string | null = null;

  constructor() {
    const wanted = computed(() => ({
      id: this.documentId(),
      format: this.format(),
      attempt: this.attempt(),
    }));

    toObservable(wanted)
      .pipe(
        tap(() => {
          this.release();
          this.loading.set(true);
          this.error.set(null);
        }),
        // A new choice cancels the request of the previous one
        switchMap(({ id, format }) =>
          this.api.downloadPdf(id, format).pipe(
            catchError((failure: unknown) => {
              this.error.set(asApiError(failure));
              this.loading.set(false);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((file) => {
        this.show(file);
      });

    inject(DestroyRef).onDestroy(() => {
      this.release();
    });
  }

  protected choose(format: PdfFormat): void {
    this.format.set(format);
  }

  protected reload(): void {
    this.attempt.update((value) => value + 1);
  }

  protected save(): void {
    const file = this.file();
    if (file !== null) {
      this.saver.save(file);
    }
  }

  private show(file: FileDownload): void {
    // The type is forced so the frame can only ever treat the bytes as a PDF
    const blob = new Blob([file.blob], { type: 'application/pdf' });
    this.objectUrl = this.urls.create(blob);
    this.file.set({ blob, fileName: file.fileName });
    this.source.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl));
    this.loading.set(false);
  }

  private release(): void {
    this.source.set(null);
    this.file.set(null);
    if (this.objectUrl !== null) {
      this.urls.revoke(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
