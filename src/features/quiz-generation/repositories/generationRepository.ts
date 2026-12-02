import { createClient } from "@/server/supabase/server";
import type { GeneratedQuestion, StoredQuestion } from "../schemas/question";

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
      status: "running",
      stage: "Retrieving source sections",
      model,
      prompt_version: "medquiz-question-v1",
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
  await supabase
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
}

export async function insertValidatedQuestionsRepository(
  jobId: string,
  questions: GeneratedQuestion[],
  sourceMode: string,
) {
  const supabase = await createClient();
  const rows = questions.map((question) => ({
    job_id: jobId,
    type: question.type,
    stem: question.stem,
    choices: question.choices,
    correct: question.correct,
    explanation: question.explanation,
    distractor_notes: question.distractorNotes,
    subject: question.subject ?? null,
    topic: question.topic ?? null,
    difficulty: null,
    cognitive_level: null,
    source_chunk_ids: question.sourceChunkIds,
    source_mode: sourceMode,
    validation_status: "auto-validated",
  }));

  const { data, error } = await supabase
    .from("questions")
    .insert(rows)
    .select(
      "id,job_id,type,stem,choices,correct,explanation,distractor_notes,subject,topic,source_chunk_ids,source_mode,validation_status",
    );

  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    jobId: row.job_id,
    type: row.type,
    stem: row.stem,
    choices: row.choices,
    correct: row.correct,
    explanation: row.explanation,
    distractorNotes: row.distractor_notes,
    subject: row.subject ?? undefined,
    topic: row.topic ?? undefined,
    sourceChunkIds: row.source_chunk_ids,
    referenceAssisted: row.source_mode === "reference-assisted",
    validationStatus: row.validation_status,
  })) as StoredQuestion[];
}
