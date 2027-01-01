// Hosts where plain http is acceptable because the traffic never leaves the machine
const LOOPBACK_HOSTS: readonly string[] = ['localhost', '127.0.0.1', '[::1]'];

/** The API address can only be typed on a local portal, a published one already has its own API. */
export function canChooseApi(portalHost: string): boolean {
  return LOOPBACK_HOSTS.includes(portalHost);
}

/** Normalized API base URL, an empty string means same origin, null means the value is not acceptable. */
export function normalizeApiBaseUrl(raw: string): string | null {
  const value = raw.trim();
  if (value === '') {
    return '';
  }

  if (!/^https?:\/\//i.test(value) || value.includes('?') || value.includes('#')) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  const hasCredentials = url.username !== '' || url.password !== '';
  const insecureRemote = url.protocol === 'http:' && !LOOPBACK_HOSTS.includes(url.hostname);
  if (hasCredentials || insecureRemote) {
    return null;
  }

  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}
