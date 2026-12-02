"use server";

import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { revalidatePath } from "next/cache";
import { log } from "@/shared/lib/logger";

const reportSchema = z.object({
  questionId: z.string().uuid(),
  reason: z.enum(["wrong-answer", "off-source", "unclear", "other"]),
  details: z.string().trim().max(1000).optional(),
});

export async function reportQuestionAction(
  input: unknown,
): Promise<Result<null>> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid report." },
    };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const { data: ownedQuestion } = await supabase
    .from("questions")
    .select("id,generation_jobs!inner(user_id)")
    .eq("id", parsed.data.questionId)
    .eq("generation_jobs.user_id", userId)
    .maybeSingle();

  if (!ownedQuestion) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Question is not in your exam." },
    };
  }

  const { error } = await supabase.from("question_reports").insert({
    question_id: parsed.data.questionId,
    user_id: userId,
    reason: parsed.data.reason,
    details: parsed.data.details ?? null,
  });

  await supabase
    .from("questions")
    .update({ validation_status: "reported" })
    .eq("id", parsed.data.questionId);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Could not submit the report." },
    };
  }

  revalidatePath("/review");
  log("info", "question.reported", {
    questionId: parsed.data.questionId,
    userId,
    reason: parsed.data.reason,
  });
  return { ok: true, value: null };
}
