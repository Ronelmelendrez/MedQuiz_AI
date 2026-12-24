"use server";

import { z } from "zod";
import { createClient } from "@/server/supabase/server";
import { decodeCursor } from "@/shared/lib/pagination/cursor";
import { pageSizeSchema } from "@/shared/lib/pagination/schemas";
import type { Page } from "@/shared/lib/pagination/types";
import type { Result } from "@/shared/lib/result";
import { getQuizHistory } from "../queries/getQuizHistory";
import type { QuizHistoryItem } from "../repositories/historyRepository";

const inputSchema = z.object({
  cursor: z.string().min(1).nullable(),
  limit: pageSizeSchema.default(20),
  filters: z
    .object({
      subjectId: z.string().uuid().optional(),
      topicId: z.string().uuid().optional(),
      status: z.enum(["completed", "in_progress"]).optional(),
    })
    .optional(),
});

export async function loadQuizHistoryAction(
  input: unknown,
): Promise<Result<Page<QuizHistoryItem>>> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid history page." },
    };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (typeof userId !== "string") {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const cursor = parsed.data.cursor ? decodeCursor(parsed.data.cursor) : null;
  if (parsed.data.cursor && !cursor) {
    return {
      ok: true,
      value: await getQuizHistory(userId, {
        limit: parsed.data.limit,
        filters: parsed.data.filters,
      }),
    };
  }

  return {
    ok: true,
    value: await getQuizHistory(userId, {
      limit: parsed.data.limit,
      cursor: parsed.data.cursor ?? undefined,
      decodedCursor: cursor,
      filters: parsed.data.filters,
    }),
  };
}
