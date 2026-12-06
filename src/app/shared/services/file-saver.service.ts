import { DOCUMENT, Injectable, inject } from '@angular/core';
import { FileDownload } from '../../core/api/file-download';
import { ObjectUrls } from './object-urls.service';

/** Saves a downloaded blob through a temporary link. */
@Injectable({ providedIn: 'root' })
export class FileSaver {
  private readonly document = inject(DOCUMENT);
  private readonly urls = inject(ObjectUrls);

  save(file: FileDownload): void {
    const url = this.urls.create(file.blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = file.fileName;
    this.document.body.append(link);
    link.click();
    link.remove();
    // Released later, some browsers start reading the blob after the click returns
    setTimeout(() => {
      this.urls.revoke(url);
    }, 10_000);
  }
}
