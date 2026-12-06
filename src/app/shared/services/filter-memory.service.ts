import { Injectable } from '@angular/core';

/** Free text filters stay in memory: names and document numbers must not reach the address bar. */
@Injectable({ providedIn: 'root' })
export class FilterMemory {
  private readonly values = new Map<string, string>();
  private readonly fingerprints = new Map<string, string>();

  recall(name: string): string {
    return this.values.get(name) ?? '';
  }

  remember(name: string, value: string): void {
    this.values.set(name, value);
  }

  /** Keeps the texts of a screen only while the address filters are the ones they were typed with. */
  reconcile(scope: string, fingerprint: string): void {
    if ((this.fingerprints.get(scope) ?? '') === fingerprint) {
      return;
    }

    this.fingerprints.set(scope, fingerprint);
    for (const name of this.values.keys()) {
      if (name.startsWith(`${scope}.`)) {
        this.values.delete(name);
      }
    }
  }
}
