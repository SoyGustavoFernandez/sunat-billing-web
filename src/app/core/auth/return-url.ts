// Only internal paths are followed after signing in, anything else falls back to the home page
export function safeReturnUrl(candidate: string | null): string {
  if (candidate === null || !candidate.startsWith('/') || /^\/[/\\]/.test(candidate)) {
    return '/';
  }

  return candidate.startsWith('/login') ? '/' : candidate;
}
