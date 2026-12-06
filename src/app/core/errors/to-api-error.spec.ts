import { HttpErrorResponse } from '@angular/common/http';
import { parseRetryAfter, toApiError } from './to-api-error';

describe('toApiError', () => {
  it('parseRetryAfter_SecondsDateOrGarbage_ReturnsSeconds', () => {
    const now = Date.parse('2026-12-05T10:00:00Z');

    expect(parseRetryAfter('60', now)).toBe(60);
    expect(parseRetryAfter('Sat, 05 Dec 2026 10:00:30 GMT', now)).toBe(30);
    expect(parseRetryAfter('soon', now)).toBeNull();
    expect(parseRetryAfter(null, now)).toBeNull();
  });

  it('toApiError_UnparsableSuccessBody_ReportsAnInvalidResponse', async () => {
    const error = await toApiError(new HttpErrorResponse({ status: 200, error: '<html>' }));

    expect(error.code).toBe('Portal.Response.Invalid');
  });

  it('toApiError_HtmlErrorPage_KeepsTheStatus', async () => {
    const error = await toApiError(new HttpErrorResponse({ status: 502, error: '<html>' }));

    expect(error.status).toBe(502);
    expect(error.code).toBeNull();
    expect(error.message).toBe('La API no está disponible en este momento.');
  });
});
