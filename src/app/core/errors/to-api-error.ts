import { HttpErrorResponse } from '@angular/common/http';
import { ApiError } from './api-error';

type Json = Readonly<Record<string, unknown>>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

// Downloads ask for a blob, so their problem details arrive as a blob too
async function readProblem(body: unknown): Promise<Json> {
  try {
    const raw = body instanceof Blob ? await body.text() : body;
    const parsed: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return isObject(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function fieldErrors(value: unknown): Record<string, string[]> {
  if (!isObject(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value).map(([field, codes]) => [
      field,
      Array.isArray(codes) ? codes.filter((code): code is string => typeof code === 'string') : [],
    ]),
  );
}

/** Seconds of a Retry-After header, which is either a number or an HTTP date. */
export function parseRetryAfter(header: string | null, now: number = Date.now()): number | null {
  if (header === null || header.trim() === '') {
    return null;
  }

  if (/^\s*\d+\s*$/.test(header)) {
    return Number(header);
  }

  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, Math.ceil((date - now) / 1000));
}

/** Turns any failure of an HTTP call into an ApiError. */
export async function toApiError(error: unknown): Promise<ApiError> {
  if (error instanceof ApiError) {
    return error;
  }

  if (!(error instanceof HttpErrorResponse)) {
    return new ApiError({ status: 0 });
  }

  // A successful status here means the body could not be parsed, typically an HTML page
  if (error.status >= 200 && error.status < 300) {
    return new ApiError({ status: error.status, code: 'Portal.Response.Invalid' });
  }

  const problem = await readProblem(error.error);
  return new ApiError({
    status: error.status,
    code: text(problem['code']),
    detail: text(problem['detail']),
    traceId: text(problem['traceId']),
    fieldErrors: fieldErrors(problem['errors']),
    retryAfterSeconds: parseRetryAfter(error.headers.get('Retry-After')),
  });
}
