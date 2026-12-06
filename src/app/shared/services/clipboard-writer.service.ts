import { DOCUMENT, Injectable, inject } from '@angular/core';

/** Copies text, false when the browser does not allow it (plain http, permissions). */
@Injectable({ providedIn: 'root' })
export class ClipboardWriter {
  private readonly document = inject(DOCUMENT);

  async write(text: string): Promise<boolean> {
    const clipboard = this.document.defaultView?.navigator.clipboard;
    if (!clipboard) {
      return false;
    }

    try {
      await clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
}
