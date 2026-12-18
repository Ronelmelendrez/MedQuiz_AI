import { beforeEach, describe, expect, it, vi } from "vitest";
import { encodeCursor } from "@/shared/lib/pagination/cursor";

const mocks = vi.hoisted(() => ({
  getClaims: vi.fn(),
  getSubjectQuizzes: vi.fn(),
  getSubjectReviewQuestions: vi.fn(),
}));

vi.mock("@/server/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getClaims: mocks.getClaims },
  })),
}));

vi.mock("../queries/getSubjectWorkspace", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../queries/getSubjectWorkspace")>();
  return {
    ...original,
    getSubjectQuizzes: mocks.getSubjectQuizzes,
    getSubjectReviewQuestions: mocks.getSubjectReviewQuestions,
  };
});

import {
  loadSubjectQuizzesAction,
  loadSubjectReviewAction,
} from "../actions/loadSubjectLists";

describe("loadSubjectReviewAction", () => {
  beforeEach(() => {
    mocks.getClaims.mockResolvedValue({
      data: { claims: { sub: "user-id" } },
    });
    mocks.getSubjectQuizzes.mockResolvedValue({
      items: [],
      nextCursor: null,
    });
    mocks.getSubjectReviewQuestions.mockResolvedValue({
      items: [],
      nextCursor: null,
    });
  });

  it("uses a review cursor with a numeric UTC offset", async () => {
    const subjectId = "11111111-1111-4111-8111-111111111111";
    const cursor = encodeCursor({
      lastAttemptAt: "2026-12-18T15:34:09.708+00:00",
      id: "22222222-2222-4222-8222-222222222222",
    });

    await loadSubjectReviewAction({ subjectId, cursor, limit: 20 });

    expect(mocks.getSubjectReviewQuestions).toHaveBeenCalledWith(subjectId, {
      limit: 20,
      cursor: {
        lastAttemptAt: "2026-12-18T15:34:09.708+00:00",
        id: "22222222-2222-4222-8222-222222222222",
      },
    });
  });

  it("passes review filters to the review query", async () => {
    const subjectId = "11111111-1111-4111-8111-111111111111";
    const topicId = "33333333-3333-4333-8333-333333333333";
    const quizId = "44444444-4444-4444-8444-444444444444";

    await loadSubjectReviewAction({
      subjectId,
      cursor: null,
      limit: 20,
      topicId,
      quizId,
      flagged: true,
    });

    expect(mocks.getSubjectReviewQuestions).toHaveBeenCalledWith(subjectId, {
      limit: 20,
      cursor: null,
      topicId,
      quizId,
      flagged: true,
    });
  });

  it("uses a quiz cursor with a numeric UTC offset", async () => {
    const subjectId = "11111111-1111-4111-8111-111111111111";
    const cursor = encodeCursor({
      createdAt: "2026-12-18T15:34:09.708+00:00",
      id: "22222222-2222-4222-8222-222222222222",
    });

    await loadSubjectQuizzesAction({ subjectId, cursor, limit: 20 });

    expect(mocks.getSubjectQuizzes).toHaveBeenCalledWith(subjectId, {
      limit: 20,
      cursor: {
        createdAt: "2026-12-18T15:34:09.708+00:00",
        id: "22222222-2222-4222-8222-222222222222",
      },
    });
  });
});
