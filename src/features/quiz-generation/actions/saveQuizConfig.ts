"use server";

import { revalidatePath } from "next/cache";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { parseQuizConfig } from "../services/quiz-config";
import { createQuizConfigRepository } from "../repositories/quiz-configRepository";
import type { QuizConfig } from "../schemas/quiz-config";

export async function saveQuizConfigAction(
  input: unknown,
): Promise<Result<QuizConfig>> {
  const parsed = parseQuizConfig(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message:
          parsed.error.issues[0]?.message ?? "Invalid quiz configuration.",
      },
    };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;

  if (!userId) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  if (
    parsed.data.topicId &&
    !(
      await supabase
        .from("topics")
        .select("id")
        .eq("id", parsed.data.topicId)
        .eq("user_id", userId)
        .maybeSingle()
    ).data
  ) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "That topic is not available." },
    };
  }

  try {
    const config = await createQuizConfigRepository(userId, parsed.data);
    revalidatePath("/generate");
    return { ok: true, value: config };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not save the quiz configuration.",
      },
    };
  }
}
