"use server";

import { z } from "zod";
import { decodeOpaqueCursor } from "@/shared/lib/pagination/cursor";
import { pageSizeSchema } from "@/shared/lib/pagination/schemas";
import type { Page } from "@/shared/lib/pagination/types";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import {
  getSubjectQuizzes,
  getSubjectReviewQuestions,
  type SubjectQuiz,
  type SubjectReviewQuestion,
} from "../queries/getSubjectWorkspace";

const quizCursorSchema = z.object({
  createdAt: z.string().datetime({ offset: true }),
  id: z.string().uuid(),
});

const reviewCursorSchema = z.object({
  lastAttemptAt: z.string().datetime({ offset: true }),
  id: z.string().uuid(),
});

export async function loadSubjectQuizzesAction(input: unknown): Promise<
  Result<Page<SubjectQuiz>>
> {
  const parsed = z
    .object({
      subjectId: z.string().uuid(),
      cursor: z.string().nullable(),
      limit: pageSizeSchema.default(20),
    })
    .safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid quiz page." },
    };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (typeof data?.claims?.sub !== "string") {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const decoded = parsed.data.cursor
    ? quizCursorSchema.safeParse(decodeOpaqueCursor(parsed.data.cursor))
    : null;
  if (parsed.data.cursor && !decoded?.success) {
    return { ok: true, value: await getSubjectQuizzes(parsed.data.subjectId, { limit: parsed.data.limit }) };
  }

  return {
    ok: true,
    value: await getSubjectQuizzes(parsed.data.subjectId, {
      limit: parsed.data.limit,
      cursor: decoded?.success ? decoded.data : null,
    }),
  };
}

export async function loadSubjectReviewAction(input: unknown): Promise<
  Result<Page<SubjectReviewQuestion>>
> {
  const parsed = z
    .object({
      subjectId: z.string().uuid(),
      cursor: z.string().nullable(),
      limit: pageSizeSchema.default(20),
      topicId: z.string().uuid().nullable().optional(),
      quizCount: z.number().int().positive().nullable().optional(),
      flagged: z.boolean().optional(),
    })
    .safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid review page." },
    };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (typeof data?.claims?.sub !== "string") {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const decoded = parsed.data.cursor
    ? reviewCursorSchema.safeParse(decodeOpaqueCursor(parsed.data.cursor))
    : null;
  if (parsed.data.cursor && !decoded?.success) {
    return {
      ok: true,
      value: await getSubjectReviewQuestions(parsed.data.subjectId, {
        limit: parsed.data.limit,
        topicId: parsed.data.topicId,
        quizCount: parsed.data.quizCount ?? undefined,
        flagged: parsed.data.flagged,
      }),
    };
  }

  return {
    ok: true,
    value: await getSubjectReviewQuestions(parsed.data.subjectId, {
      limit: parsed.data.limit,
      cursor: decoded?.success ? decoded.data : null,
      topicId: parsed.data.topicId,
      quizCount: parsed.data.quizCount ?? undefined,
      flagged: parsed.data.flagged,
    }),
  };
}
