// Values of the address bar are untrusted: anything malformed is ignored

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const PAGE_SIZES: readonly number[] = [20, 50, 100];

export function isGuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && GUID.test(value);
}

export function guidValue(value: string | null): string | undefined {
  return isGuid(value) ? value : undefined;
}

export function positiveInteger(value: string | null): number | undefined {
  return value !== null && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : undefined;
}

export function pageValue(value: string | null): number {
  return positiveInteger(value) ?? 1;
}

export function pageSizeValue(value: string | null): number {
  const size = positiveInteger(value);
  return size !== undefined && PAGE_SIZES.includes(size) ? size : 20;
}

export function oneOf<T extends string>(
  value: string | null,
  allowed: readonly T[],
): T | undefined {
  return allowed.find((candidate) => candidate === value);
}

export function dateValue(value: string | null): string | undefined {
  if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : undefined;
}
