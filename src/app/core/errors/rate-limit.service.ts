import { Injectable } from '@angular/core';

/** Remembers the Retry-After windows so the portal does not keep hitting a blocked API. */
@Injectable({ providedIn: 'root' })
export class RateLimitService {
  private readonly blockedUntil = new Map<string, number>();

  block(bucket: string, seconds: number): void {
    this.blockedUntil.set(bucket, Date.now() + seconds * 1000);
  }

  remainingSeconds(bucket: string): number {
    const until = this.blockedUntil.get(bucket) ?? 0;
    return Math.max(0, Math.ceil((until - Date.now()) / 1000));
  }
}
