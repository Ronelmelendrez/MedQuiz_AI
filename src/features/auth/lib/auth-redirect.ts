export const DEFAULT_AUTH_REDIRECT = "/onboarding";

/**
 * Only allow same-origin, relative redirect targets. This prevents open
 * redirects such as `?next=https://evil.example` or protocol-relative URLs.
 */
export function getSafeNextPath(
  value: string | null | undefined,
  fallback: string = DEFAULT_AUTH_REDIRECT,
): string {
  if (!value) return fallback;

  const trimmed = value.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;

  // Resolve against a dummy origin to make sure the path cannot escape it.
  try {
    const resolved = new URL(trimmed, "http://localhost");
    if (resolved.origin !== "http://localhost") return fallback;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
}

export function getAuthCallbackPath(next?: string | null): string {
  const safeNext = getSafeNextPath(next);
  return `/auth/callback?next=${encodeURIComponent(safeNext)}`;
}
