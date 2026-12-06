import { DOCUMENT, Injectable, inject } from '@angular/core';

export type LogoutReason = 'user' | 'invalid-key';

/** Full page navigations, which are the only reliable way to drop every piece of data held in memory. */
@Injectable({ providedIn: 'root' })
export class BrowserNavigation {
  private readonly document = inject(DOCUMENT);

  reloadAtLogin(reason: LogoutReason): void {
    const url = new URL('login', this.document.baseURI);
    if (reason !== 'user') {
      url.searchParams.set('reason', reason);
    }

    this.document.defaultView?.location.replace(url.href);
  }
}
