import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiUrl } from './api-url.service';
import { FileDownload, toFileDownload } from './file-download';
import {
  DocumentDetail,
  DocumentFilters,
  DocumentListItem,
  PdfFormat,
  RetryResult,
} from './models/document.model';
import { Page } from './models/page.model';
import { toHttpParams } from './to-http-params';

/** Documents of every tenant, downloads arrive as blobs because plain links cannot send the key. */
@Injectable({ providedIn: 'root' })
export class AdminDocumentsApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(ApiUrl);

  list(filters: DocumentFilters = {}): Observable<Page<DocumentListItem>> {
    return this.http.get<Page<DocumentListItem>>(this.url.of`/api/v1/admin/documents`, {
      params: toHttpParams(filters),
    });
  }

  get(documentId: string): Observable<DocumentDetail> {
    return this.http.get<DocumentDetail>(this.url.of`/api/v1/admin/documents/${documentId}`);
  }

  downloadPdf(documentId: string, format: PdfFormat = 'a4'): Observable<FileDownload> {
    return this.download(
      this.url.of`/api/v1/admin/documents/${documentId}/pdf`,
      `${documentId}.pdf`,
      new HttpParams().set('format', format),
    );
  }

  downloadXml(documentId: string): Observable<FileDownload> {
    return this.download(
      this.url.of`/api/v1/admin/documents/${documentId}/xml`,
      `${documentId}.xml`,
    );
  }

  downloadCdr(documentId: string): Observable<FileDownload> {
    return this.download(
      this.url.of`/api/v1/admin/documents/${documentId}/cdr`,
      `${documentId}.zip`,
    );
  }

  retry(documentId: string): Observable<RetryResult> {
    return this.http.post<RetryResult>(
      this.url.of`/api/v1/admin/documents/${documentId}/retry`,
      null,
    );
  }

  private download(
    url: string,
    fallbackName: string,
    params?: HttpParams,
  ): Observable<FileDownload> {
    return this.http
      .get(url, { params, observe: 'response', responseType: 'blob' })
      .pipe(map((response) => toFileDownload(response, fallbackName)));
  }
}
