import { describe, expect, it } from "vitest";
import { getSafeNextPath } from "../lib/auth-redirect";
import {
  loginSchema,
  signUpSchema,
  updatePasswordSchema,
} from "../lib/auth-validation";
import { getAuthErrorMessage } from "../lib/auth-errors";
import {
  ACCOUNT_ACTION_REAUTH_WINDOW_SECONDS,
  ADMIN_ACTION_REAUTH_WINDOW_SECONDS,
  isRetryableAuthError,
  isRecentlyAuthenticated,
} from "../lib/session-security";

describe("auth redirect safety", () => {
  it("accepts relative paths with query strings", () => {
    expect(getSafeNextPath("/library?subjectId=abc")).toBe(
      "/library?subjectId=abc",
    );
  });

  it("falls back for external and protocol-relative URLs", () => {
    expect(getSafeNextPath("https://evil.example/phish")).toBe("/onboarding");
    expect(getSafeNextPath("//evil.example")).toBe("/onboarding");
    expect(getSafeNextPath("/\\evil.example")).toBe("/onboarding");
  });

  it("falls back for empty, relative-without-slash, and control chars", () => {
    expect(getSafeNextPath(null)).toBe("/onboarding");
    expect(getSafeNextPath("dashboard")).toBe("/onboarding");
    expect(getSafeNextPath("/foo\nbar")).toBe("/onboarding");
  });

  it("supports a custom fallback", () => {
    expect(getSafeNextPath("javascript:alert(1)", "/")).toBe("/");
  });
});

describe("auth validation", () => {
  it("requires a valid email and password on login", () => {
    expect(
      loginSchema.safeParse({ email: "a@b.co", password: "secret" }).success,
    ).toBe(true);
    expect(
      loginSchema.safeParse({ email: "nope", password: "secret" }).success,
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: "a@b.co", password: "" }).success,
    ).toBe(false);
  });

  it("enforces strong passwords and matching confirmation on sign-up", () => {
    const base = {
      email: "a@b.co",
      password: "Password1",
      confirmPassword: "Password1",
    };
    expect(signUpSchema.safeParse(base).success).toBe(true);
    expect(
      signUpSchema.safeParse({
        ...base,
        password: "short1",
        confirmPassword: "short1",
      }).success,
    ).toBe(false);
    expect(
      signUpSchema.safeParse({
        ...base,
        password: "onlyletters",
        confirmPassword: "onlyletters",
      }).success,
    ).toBe(false);
    expect(
      signUpSchema.safeParse({ ...base, confirmPassword: "Password2" }).success,
    ).toBe(false);
  });

  it("validates password updates", () => {
    expect(
      updatePasswordSchema.safeParse({
        password: "NewPassw0rd",
        confirmPassword: "NewPassw0rd",
      }).success,
    ).toBe(true);
    expect(
      updatePasswordSchema.safeParse({
        password: "NewPassw0rd",
        confirmPassword: "Different1",
      }).success,
    ).toBe(false);
  });
});

describe("recent authentication checks", () => {
  const nowMilliseconds = 1_000_000;

  it("accepts recent auth within the allowed window", () => {
    expect(
      isRecentlyAuthenticated(
        nowMilliseconds / 1000 - ADMIN_ACTION_REAUTH_WINDOW_SECONDS,
        ADMIN_ACTION_REAUTH_WINDOW_SECONDS,
        nowMilliseconds,
      ),
    ).toBe(true);
  });

  it("rejects stale, future, or missing auth times", () => {
    expect(
      isRecentlyAuthenticated(
        nowMilliseconds / 1000 - ACCOUNT_ACTION_REAUTH_WINDOW_SECONDS - 1,
        ACCOUNT_ACTION_REAUTH_WINDOW_SECONDS,
        nowMilliseconds,
      ),
    ).toBe(false);
    expect(
      isRecentlyAuthenticated(
        nowMilliseconds / 1000 + 1,
        ACCOUNT_ACTION_REAUTH_WINDOW_SECONDS,
        nowMilliseconds,
      ),
    ).toBe(false);
    expect(
      isRecentlyAuthenticated(
        undefined,
        ACCOUNT_ACTION_REAUTH_WINDOW_SECONDS,
        nowMilliseconds,
      ),
    ).toBe(false);
  });
});

describe("retryable auth failures", () => {
  it("recognizes transient fetch and server errors but not rejected sessions", () => {
    const fetchError = new Error("Auth service unavailable");
    fetchError.name = "AuthRetryableFetchError";
    const serverError = Object.assign(new Error("Auth server error"), {
      status: 503,
    });
    const rejectedSessionError = Object.assign(
      new Error("Invalid refresh token"),
      { status: 401 },
    );

    expect(isRetryableAuthError(fetchError)).toBe(true);
    expect(isRetryableAuthError(serverError)).toBe(true);
    expect(isRetryableAuthError(rejectedSessionError)).toBe(false);
    expect(isRetryableAuthError(null)).toBe(false);
  });
});

describe("auth error messages", () => {
  it("maps common Supabase errors to friendly copy", () => {
    expect(
      getAuthErrorMessage(new Error("Invalid login credentials")),
    ).toContain("Incorrect email or password");
    expect(
      getAuthErrorMessage(new Error("Email rate limit exceeded")),
    ).toContain("Too many email attempts");
    expect(getAuthErrorMessage(new Error("Failed to fetch"))).toContain(
      "could not reach the server",
    );
  });

  it("does not expose unknown error objects", () => {
    expect(getAuthErrorMessage({ secret: "boom" })).toBe(
      "Something went wrong. Please try again.",
    );
  });
});
