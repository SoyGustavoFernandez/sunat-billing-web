import { Injectable, inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';

// Encoding leaves them as they are and the URL would then name another resource
const UNSAFE_SEGMENTS: readonly string[] = ['', '.', '..'];

/** Builds the URLs of the configured API, every path parameter is encoded. */
@Injectable({ providedIn: 'root' })
export class ApiUrl {
  private readonly auth = inject(AuthService);

  of(strings: TemplateStringsArray, ...parameters: readonly string[]): string {
    const path = strings.reduce((result, part, index) => {
      const parameter = parameters[index - 1] ?? '';
      if (UNSAFE_SEGMENTS.includes(parameter)) {
        throw new Error(`Invalid path parameter in the URL of the API: "${parameter}"`);
      }

      return `${result}${encodeURIComponent(parameter)}${part}`;
    });
    return `${this.auth.apiBaseUrl()}${path}`;
  }
}
