import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  signOut: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/server/supabase/server", () => ({
  createClient: mocks.createClient,
}));
vi.mock("@/shared/lib/logger", () => ({ log: vi.fn() }));

import { signOutAction } from "../actions/signOut";

describe("sign out action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createClient.mockResolvedValue({
      auth: { signOut: mocks.signOut },
    });
    mocks.signOut.mockResolvedValue({ error: null });
  });

  it("signs out only the current session", async () => {
    await expect(
      signOutAction({ error: null }, new FormData()),
    ).rejects.toThrow("redirect:/");

    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.redirect).toHaveBeenCalledWith("/");
  });

  it("returns an error instead of redirecting when sign-out fails", async () => {
    mocks.signOut.mockResolvedValueOnce({ error: { code: "api_error" } });

    await expect(
      signOutAction({ error: null }, new FormData()),
    ).resolves.toEqual({
      error: "Could not sign out. Please try again.",
    });

    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
