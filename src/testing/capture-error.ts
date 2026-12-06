import { Observable, firstValueFrom } from 'rxjs';
import { ApiError } from '../app/core/errors/api-error';

/** Subscribes now and resolves with the ApiError the call fails with. */
export function captureError(source: Observable<unknown>): Promise<ApiError> {
  return firstValueFrom(source).then(
    () => {
      throw new Error('The call was expected to fail');
    },
    (error: unknown) => {
      expect(error).toBeInstanceOf(ApiError);
      return error as ApiError;
    },
  );
}
