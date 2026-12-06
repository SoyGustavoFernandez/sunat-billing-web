import { HttpResponse } from '@angular/common/http';

export interface FileDownload {
  readonly blob: Blob;
  readonly fileName: string;
}

function decode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

// Path separators and control characters never reach the saved file name
function sanitize(name: string): string {
  // eslint-disable-next-line no-control-regex
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
}

/** File name of a Content-Disposition header, preferring the UTF-8 form. */
export function fileNameFrom(header: string | null): string | null {
  if (header === null) {
    return null;
  }

  const extended = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header)?.[1];
  const plain = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(header);
  const name = (extended && decode(extended.trim())) ?? plain?.[1] ?? plain?.[2];
  const clean = name ? sanitize(name) : '';
  return clean === '' ? null : clean;
}

export function toFileDownload(response: HttpResponse<Blob>, fallbackName: string): FileDownload {
  return {
    blob: response.body ?? new Blob(),
    fileName: fileNameFrom(response.headers.get('Content-Disposition')) ?? fallbackName,
  };
}
