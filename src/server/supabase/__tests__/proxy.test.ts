import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createServerClient: vi.fn(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: mocks.createServerClient,
}));
vi.mock("@/shared/config/env", () => ({
  getPublicEnv: () => ({
    NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable-key",
  }),
  hasEnvVars: true,
}));

import { updateSession } from "../proxy";

describe("Supabase proxy session handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a retry page instead of redirecting on retryable auth failures", async () => {
    const error = new Error("Auth service unavailable");
    error.name = "AuthRetryableFetchError";
    mocks.createServerClient.mockReturnValue({
      auth: {
        getClaims: vi.fn().mockResolvedValue({
          data: null,
          error,
        }),
      },
    });

    const response = await updateSession(
      new NextRequest("https://medquiz.ai/dashboard"),
    );

    expect(response.headers.get("x-middleware-rewrite")).toContain(
      "/auth/session-unavailable",
    );
    expect(response.headers.get("location")).toBeNull();
  });

  it("redirects rejected sessions to login", async () => {
    mocks.createServerClient.mockReturnValue({
      auth: {
        getClaims: vi.fn().mockResolvedValue({
          data: { claims: null },
          error: null,
        }),
      },
    });

    const response = await updateSession(
      new NextRequest("https://medquiz.ai/dashboard"),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/auth/login");
  });
});
