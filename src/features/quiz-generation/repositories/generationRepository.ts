import { z } from "zod";
import { createClient } from "@/server/supabase/server";
import type { Result } from "@/shared/lib/result";
import {
  questionChoiceIdValues,
  questionChoiceSchema,
  questionTypeValues,
  answerModeValues,
  type GeneratedQuestion,
  type StoredQuestion,
} from "../schemas/question";
import { QUESTION_GENERATION_PROMPT_VERSION } from "@/server/ai/prompts/question-generation";

const insertedQuestionSchema = z.object({
  id: z.string().uuid(),
  job_id: z.string().uuid(),
  type: z.enum(questionTypeValues),
  answer_mode: z.enum(answerModeValues),
  stem: z.string(),
  choices: z.array(questionChoiceSchema),
  correct: z.array(z.enum(questionChoiceIdValues)),
  explanation: z.string(),
  distractor_notes: z.record(z.string(), z.string()),
  subject: z.string().nullable(),
  topic: z.string().nullable(),
  source_chunk_ids: z.array(z.string().uuid()),
  source_document: z.string().nullable(),
  source_page: z.number().int().nullable(),
  source_mode: z.enum(["material-only", "reference-assisted"]),
  validation_status: z.enum([
    "unvalidated",
    "auto-validated",
    "reported",
    "rejected",
  ]),
});

const atomicQuestionInsertResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    questions: z.array(insertedQuestionSchema),
  }),
  z.object({
    ok: z.literal(false),
    code: z.enum([
      "VALIDATION",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "NOT_FOUND",
      "INTERNAL",
    ]),
    message: z.string(),
  }),
]);

export async function createGenerationJobRepository(
  userId: string,
  configId: string,
  model: string,
) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("generation_jobs")
    .insert({
      user_id: userId,
      config_id: configId,
      status: "queued",
      stage: "Retrieving source sections",
      model,
      prompt_version: QUESTION_GENERATION_PROMPT_VERSION,
    })
    .select("id,status,stage,produced,validated,error")
    .single();

  if (error) throw error;
  return data;
}

export async function updateGenerationJobRepository(
  userId: string,
  jobId: string,
  input: {
    status: "queued" | "running" | "completed" | "failed" | "cancelled";
    stage: string;
    produced: number;
    validated: number;
    error?: string | null;
  },
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("generation_jobs")
    .update({
      status: input.status,
      stage: input.stage,
      produced: input.produced,
      validated: input.validated,
      error: input.error ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", jobId)
    .eq("user_id", userId);

  if (error) throw error;
}

export async function getGenerationJobRepository(
  userId: string,
  jobId: string,
) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("generation_jobs")
    .select("id,config_id,status,stage,produced,validated,error")
    .eq("id", jobId)
    .eq("user_id", userId)
    .single();

  if (error) throw error;
  return data;
}

export async function cancelGenerationJobRepository(
  userId: string,
  jobId: string,
) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("generation_jobs")
    .update({
      status: "cancelled",
      stage: "Cancelled by user",
      error: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", jobId)
    .eq("user_id", userId)
    .in("status", ["queued", "running"])
    .select("id,config_id,status,stage,produced,validated,error")
    .maybeSingle();

  if (error) throw error;
  if (data) return data;

  const { data: currentJob, error: currentJobError } = await supabase
    .from("generation_jobs")
    .select("id,config_id,status,stage,produced,validated,error")
    .eq("id", jobId)
    .eq("user_id", userId)
    .maybeSingle();

  if (currentJobError) throw currentJobError;
  return currentJob;
}

export async function insertValidatedQuestionsRepository(
  jobId: string,
  questions: GeneratedQuestion[],
  expectedChunkSetIds: ReadonlyMap<string, string>,
): Promise<Result<StoredQuestion[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "insert_generation_questions_if_sources_approved",
    {
      p_job_id: jobId,
      p_expected_chunk_sets: [...expectedChunkSetIds].map(
        ([material_id, chunk_set_id]) => ({ material_id, chunk_set_id }),
      ),
      p_questions: questions.map((question) => ({
        type: question.type,
        answer_mode: question.answerMode,
        stem: question.stem,
        choices: question.choices,
        correct: question.correct,
        explanation: question.explanation,
        distractor_notes: question.distractorNotes,
        subject: question.subject ?? null,
        topic: question.topic ?? null,
        source_chunk_ids: question.sourceChunkIds,
      })),
    },
  );

  if (error) throw error;

  const parsedResult = atomicQuestionInsertResultSchema.safeParse(data);
  if (!parsedResult.success) {
    throw new Error("Atomic question insertion returned an invalid response.");
  }
  if (!parsedResult.data.ok) {
    return {
      ok: false,
      error: {
        code: parsedResult.data.code,
        message: parsedResult.data.message,
      },
    };
  }

  return {
    ok: true,
    value: parsedResult.data.questions.map((row) => ({
      id: row.id,
      jobId: row.job_id,
      type: row.type,
      answerMode: row.answer_mode,
      stem: row.stem,
      choices: row.choices,
      correct: row.correct,
      explanation: row.explanation,
      distractorNotes: row.distractor_notes,
      subject: row.subject ?? undefined,
      topic: row.topic ?? undefined,
      sourceChunkIds: row.source_chunk_ids,
      sourceDocument: row.source_document ?? undefined,
      sourcePage: row.source_page ?? undefined,
      referenceAssisted: row.source_mode === "reference-assisted",
      validationStatus: row.validation_status,
    })),
  };
}
