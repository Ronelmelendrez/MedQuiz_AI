import { beforeEach, describe, expect, it, vi } from "vitest";
import { encodeCursor } from "@/shared/lib/pagination/cursor";

const mocks = vi.hoisted(() => ({
  getClaims: vi.fn(),
  getQuizHistory: vi.fn(),
}));

vi.mock("@/server/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getClaims: mocks.getClaims },
  })),
}));

vi.mock("../queries/getQuizHistory", () => ({
  getQuizHistory: mocks.getQuizHistory,
}));

import { loadQuizHistoryAction } from "../actions/loadQuizHistory";

describe("loadQuizHistoryAction", () => {
  beforeEach(() => {
    mocks.getQuizHistory.mockClear();
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: "user-id" } },
    });
    mocks.getQuizHistory.mockResolvedValue({
      items: [],
      nextCursor: null,
    });
  });

  it("uses a history cursor with a numeric UTC offset", async () => {
    const cursor = encodeCursor({
      startedAt: "2026-12-18T15:34:09.708+00:00",
      id: "22222222-2222-4222-8222-222222222222",
    });

    await loadQuizHistoryAction({ cursor, limit: 20 });

    expect(mocks.getQuizHistory).toHaveBeenCalledWith("user-id", {
      limit: 20,
      cursor,
      decodedCursor: {
        startedAt: "2026-12-18T15:34:09.708+00:00",
        id: "22222222-2222-4222-8222-222222222222",
      },
    });
  });

  it("passes subject, topic, and status filters to the history query", async () => {
    const filters = {
      subjectId: "11111111-1111-4111-8111-111111111111",
      topicId: "33333333-3333-4333-8333-333333333333",
      status: "in_progress" as const,
    };

    await loadQuizHistoryAction({ cursor: null, limit: 20, filters });

    expect(mocks.getQuizHistory).toHaveBeenLastCalledWith("user-id", {
      limit: 20,
      cursor: undefined,
      decodedCursor: null,
      filters,
    });
  });
});
