export const PLATFORM_KEY_HEADER = 'X-Platform-Key';

// Routes that accept the platform key, everything else is called without it
const ADMIN_PREFIX = '/api/v1/admin/';
const REGISTRATION_PATH = '/api/v1/tenants';

export type ProtectedRoute = 'admin' | 'registration';

/** Kind of platform route of a URL, whatever its host. */
export function protectedRouteOf(method: string, pathname: string): ProtectedRoute | null {
  if (pathname.includes(ADMIN_PREFIX)) {
    return 'admin';
  }

  return method === 'POST' && pathname.endsWith(REGISTRATION_PATH) ? 'registration' : null;
}

/** True only when the request goes to a platform route of the configured API. */
export function requiresPlatformKey(
  method: string,
  requestUrl: string,
  apiBaseUrl: string,
  documentUrl: string,
): boolean {
  const target = new URL(requestUrl, documentUrl);
  const api = new URL(apiBaseUrl === '' ? '/' : apiBaseUrl, documentUrl);
  if (target.origin !== api.origin || target.username !== '' || target.password !== '') {
    return false;
  }

  const basePath = apiBaseUrl === '' ? '' : api.pathname.replace(/\/+$/, '');
  return (
    target.pathname.startsWith(`${basePath}${ADMIN_PREFIX}`) ||
    (method === 'POST' && target.pathname === `${basePath}${REGISTRATION_PATH}`)
  );
}
