export const ACCOUNT_ACTION_REAUTH_WINDOW_SECONDS = 10 * 60;
export const ADMIN_ACTION_REAUTH_WINDOW_SECONDS = 5 * 60;

export function isRetryableAuthError(error: unknown) {
  if (!(error instanceof Error)) return false;
  if (error.name === "AuthRetryableFetchError") return true;

  if ("status" in error && typeof error.status === "number") {
    return error.status === 0 || error.status >= 500;
  }

  return false;
}

export function isRecentlyAuthenticated(
  authTime: unknown,
  maxAgeSeconds: number,
  nowMilliseconds = Date.now(),
) {
  if (typeof authTime !== "number" || !Number.isFinite(authTime)) return false;

  const secondsSinceAuth = nowMilliseconds / 1000 - authTime;
  return secondsSinceAuth >= 0 && secondsSinceAuth <= maxAgeSeconds;
}
