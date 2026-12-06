import { ParamMap, Params } from '@angular/router';

// Paging says nothing about what is being searched
const PAGING = new Set(['page', 'pageSize']);

/** Stable text of the filters of an address, without paging and without empty values. */
export function filterFingerprint(params: Params): string {
  return Object.entries(params)
    .filter(([name, value]) => !PAGING.has(name) && value !== undefined && value !== null)
    .map(([name, value]) => [name, String(value)] as const)
    .filter(([, value]) => value !== '')
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, value]) => `${name}=${value}`)
    .join('&');
}

/** Same fingerprint for the query params the router already parsed. */
export function mapFingerprint(params: ParamMap): string {
  return filterFingerprint(Object.fromEntries(params.keys.map((key) => [key, params.get(key)])));
}
