import { DestroyRef, inject, signal } from '@angular/core';

/** Seconds left of a Retry-After window, used to hold a button until it passes. */
export class Countdown {
  private readonly left = signal(0);
  private timer: ReturnType<typeof setInterval> | undefined;

  readonly remaining = this.left.asReadonly();

  constructor(destroyRef: DestroyRef = inject(DestroyRef)) {
    destroyRef.onDestroy(() => {
      clearInterval(this.timer);
    });
  }

  start(seconds: number): void {
    clearInterval(this.timer);
    this.left.set(Math.max(0, seconds));
    const until = Date.now() + seconds * 1000;
    this.timer = setInterval(() => {
      this.left.set(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
      if (this.left() === 0) {
        clearInterval(this.timer);
      }
    }, 1000);
  }
}
