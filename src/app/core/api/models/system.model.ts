export type SunatEnvironmentName = 'BETA' | 'PROD';

export interface AdminSystemInfo {
  readonly environment: SunatEnvironmentName;
  readonly sandboxEnabled: boolean;
  readonly apiVersion: string;
  readonly serverTime: string;
  readonly limaDate: string;
}

/** Tells a real answer of the API apart from whatever another server may return. */
export function isAdminSystemInfo(value: unknown): value is AdminSystemInfo {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Partial<Record<keyof AdminSystemInfo, unknown>>;
  return (
    (candidate.environment === 'BETA' || candidate.environment === 'PROD') &&
    typeof candidate.sandboxEnabled === 'boolean'
  );
}
