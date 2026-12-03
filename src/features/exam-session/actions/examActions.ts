"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { autosaveAnswerSchema } from "../schemas/exam";
import {
  autosaveAnswerRepository,
  createExamSessionRepository,
  submitExamRepository,
} from "../repositories/examRepository";

export async function startExamAction(
  configId: string,
  jobId: string,
): Promise<Result<string>> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  try {
    const session = await createExamSessionRepository(userId, configId, jobId);
    revalidatePath(`/exam/${session.id}`);
    return { ok: true, value: session.id };
  } catch {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Could not start the exam." },
    };
  }
}

export async function startExamAndRedirectAction(
  configId: string,
  jobId: string,
) {
  const result = await startExamAction(configId, jobId);
  if (!result.ok) throw new Error(result.error.message);
  redirect(`/exam/${result.value}`);
}

export async function autosaveAnswerAction(
  input: unknown,
): Promise<Result<null>> {
  const parsed = autosaveAnswerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Invalid answer state." },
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

  try {
    await autosaveAnswerRepository({
      userId,
      sessionId: parsed.data.sessionId,
      questionId: parsed.data.questionId,
      selected: parsed.data.selected,
      flagged: parsed.data.flagged,
      timeSpent: parsed.data.timeSpent,
    });
    revalidatePath(`/exam/${parsed.data.sessionId}`);
    return { ok: true, value: null };
  } catch {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Could not save this answer." },
    };
  }
}

export async function submitExamAction(
  sessionId: string,
): Promise<Result<null>> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  try {
    await submitExamRepository(userId, sessionId);
    revalidatePath(`/results/${sessionId}`);
    revalidatePath(`/review/${sessionId}`);
    return { ok: true, value: null };
  } catch {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Could not submit the exam." },
    };
  }
}
