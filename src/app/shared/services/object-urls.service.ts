import { Injectable } from '@angular/core';

/** Thin wrapper over blob URLs so every creation can be paired with its release. */
@Injectable({ providedIn: 'root' })
export class ObjectUrls {
  create(blob: Blob): string {
    return URL.createObjectURL(blob);
  }

  revoke(url: string): void {
    URL.revokeObjectURL(url);
  }
}
