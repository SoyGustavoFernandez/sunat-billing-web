import { DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subject, catchError, switchMap, tap } from 'rxjs';
import { ApiError } from '../../core/errors/api-error';
import { asApiError } from './as-api-error';

/** Value, loading and error of one read, a new load cancels the previous one. */
export class RemoteData<T> {
  private readonly requests = new Subject<Observable<T> | null>();
  private readonly current = signal<T | null>(null);
  private readonly busy = signal(false);
  private readonly failure = signal<ApiError | null>(null);

  readonly value = this.current.asReadonly();
  readonly loading = this.busy.asReadonly();
  readonly error = this.failure.asReadonly();

  constructor(destroyRef: DestroyRef = inject(DestroyRef)) {
    this.requests
      .pipe(
        switchMap((request) =>
          request === null
            ? EMPTY
            : request.pipe(
                tap((value) => {
                  this.current.set(value);
                  this.busy.set(false);
                }),
                catchError((error: unknown) => {
                  // Old rows must not look like the answer of the new filters
                  this.current.set(null);
                  this.failure.set(asApiError(error));
                  this.busy.set(false);
                  return EMPTY;
                }),
              ),
        ),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe();
  }

  load(request: Observable<T>): void {
    this.busy.set(true);
    this.failure.set(null);
    this.requests.next(request);
  }

  /** Cancels the pending read and forgets what was shown. */
  clear(): void {
    this.requests.next(null);
    this.current.set(null);
    this.busy.set(false);
    this.failure.set(null);
  }
}
