import { HttpParams } from '@angular/common/http';

/** Query string without the filters that are empty or missing. */
export function toHttpParams(query: object): HttpParams {
  let params = new HttpParams();
  for (const [name, value] of Object.entries(query) as [string, unknown][]) {
    if ((typeof value === 'string' && value !== '') || typeof value === 'number') {
      params = params.set(name, value);
    }
  }

  return params;
}
