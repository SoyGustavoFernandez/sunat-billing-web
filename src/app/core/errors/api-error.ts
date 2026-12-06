import { describeError } from './error-messages';

export type ApiErrorKind =
  'network' | 'unauthorized' | 'forbidden' | 'rate-limited' | 'server' | 'client';

export interface ApiErrorInit {
  readonly status: number;
  readonly code?: string | null;
  readonly detail?: string | null;
  readonly traceId?: string | null;
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
  readonly retryAfterSeconds?: number | null;
}

/** Every failed call to the API, with a message ready to show to the user. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly detail: string | null;
  readonly traceId: string | null;
  readonly fieldErrors: Readonly<Record<string, readonly string[]>>;
  readonly retryAfterSeconds: number | null;

  constructor(init: ApiErrorInit) {
    super(describeError(init.status, init.code ?? null, init.retryAfterSeconds ?? null));
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code ?? null;
    this.detail = init.detail ?? null;
    this.traceId = init.traceId ?? null;
    this.fieldErrors = init.fieldErrors ?? {};
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
  }

  get kind(): ApiErrorKind {
    if (this.status === 0) {
      return 'network';
    }

    if (this.status === 401) {
      return 'unauthorized';
    }

    if (this.status === 403) {
      return 'forbidden';
    }

    if (this.status === 429) {
      return 'rate-limited';
    }

    return this.status >= 500 ? 'server' : 'client';
  }
}
