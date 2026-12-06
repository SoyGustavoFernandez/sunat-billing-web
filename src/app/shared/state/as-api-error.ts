import { ApiError } from '../../core/errors/api-error';

/** The interceptor already produces ApiError, anything else is treated as a network failure. */
export function asApiError(error: unknown): ApiError {
  return error instanceof ApiError ? error : new ApiError({ status: 0 });
}
