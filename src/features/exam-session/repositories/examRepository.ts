import { createClient } from "@/server/supabase/server";
import type { StoredQuestion } from "@/features/quiz-generation";
import type { ExamAnswer } from "../schemas/exam";
import {
  getExamTimeLimitSeconds,
  getRemainingExamSeconds,
} from "../services/exam-time";

export async function createExamSessionRepository(
  userId: string,
  configId: string,
  jobId: string,
) {
  const supabase = await createClient();
  const { count, error: questionsError } = await supabase
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("job_id", jobId)
    .eq("validation_status", "auto-validated")
    .eq("is_source_deleted", false);

  if (questionsError) throw questionsError;
  if (!count) {
    throw new Error("No questions remain available for this quiz.");
  }

  const { data: existing } = await supabase
    .from("exam_sessions")
    .select("id")
    .eq("user_id", userId)
    .eq("job_id", jobId)
    .is("submitted_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) return existing;

  const { data: config } = await supabase
    .from("quiz_configs")
    .select("count,vignettes")
    .eq("id", configId)
    .eq("user_id", userId)
    .single();

  const { data, error } = await supabase
    .from("exam_sessions")
    .insert({
      user_id: userId,
      config_id: configId,
      job_id: jobId,
      time_limit: getExamTimeLimitSeconds(
        config?.count ?? null,
        config?.vignettes ?? false,
      ),
    })
    .select("id")
    .single();

  if (error) throw error;
  return data;
}

export async function getExamSessionRepository(
  userId: string,
  sessionId: string,
) {
  const supabase = await createClient();
  const { data: session, error: sessionError } = await supabase
    .from("exam_sessions")
    .select("id,user_id,config_id,job_id,started_at,submitted_at,time_limit")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .single();

  if (sessionError) throw sessionError;

  const [questionsResult, answersResult] = await Promise.all([
    supabase
      .from("questions")
      .select(
        "id,job_id,type,answer_mode,stem,choices,correct,explanation,distractor_notes,subject,topic,source_chunk_ids,source_document,source_page,source_mode,validation_status",
      )
      .eq("job_id", session.job_id)
      .eq("validation_status", "auto-validated")
      .eq("is_source_deleted", false)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
    supabase
      .from("answers")
      .select("question_id,selected,flagged,time_spent")
      .eq("session_id", sessionId),
  ]);

  if (questionsResult.error) throw questionsResult.error;
  if (answersResult.error) throw answersResult.error;

  const answers: ExamAnswer[] = (answersResult.data ?? []).map((answer) => ({
    questionId: answer.question_id,
    selected: answer.selected as ExamAnswer["selected"],
    flagged: answer.flagged,
    timeSpent: answer.time_spent,
  }));

  const storedQuestions = (questionsResult.data ?? []).map((question) => ({
    id: question.id,
    jobId: question.job_id,
    type: question.type,
    answerMode: question.answer_mode,
    stem: question.stem,
    choices: question.choices,
    correct: question.correct as string[],
    explanation: question.explanation,
    distractorNotes: question.distractor_notes,
    subject: question.subject ?? undefined,
    topic: question.topic ?? undefined,
    sourceChunkIds: question.source_chunk_ids,
    sourceDocument: question.source_document ?? undefined,
    sourcePage: question.source_page ?? undefined,
    referenceAssisted: question.source_mode === "reference-assisted",
    validationStatus: question.validation_status,
  })) as StoredQuestion[];

  return {
    session,
    questions: storedQuestions,
    answers,
    remainingSeconds: getRemainingExamSeconds(
      session.time_limit,
      session.started_at,
    ),
  };
}

export async function autosaveAnswerRepository(input: {
  userId: string;
  sessionId: string;
  questionId: string;
  selected: ExamAnswer["selected"];
  flagged: boolean;
  timeSpent: number;
}) {
  const supabase = await createClient();
  const { data: session, error: sessionError } = await supabase
    .from("exam_sessions")
    .select("id,job_id,user_id")
    .eq("id", input.sessionId)
    .eq("user_id", input.userId)
    .is("submitted_at", null)
    .single();

  if (sessionError || !session) {
    throw new Error("Exam session not found");
  }

  const { data: question, error: questionError } = await supabase
    .from("questions")
    .select("id,job_id,answer_mode,choices")
    .eq("id", input.questionId)
    .eq("job_id", session.job_id)
    .eq("is_source_deleted", false)
    .single();

  if (questionError || !question) {
    throw new Error("Question not found in this exam");
  }
  const selected = input.selected ?? [];
  const choices = question.choices as Array<{ id: string }>;
  const validChoiceIds = new Set(choices.map((choice) => choice.id));
  if (
    (question.answer_mode === "single" && selected.length > 1) ||
    selected.some((choiceId) => !validChoiceIds.has(choiceId))
  ) {
    throw new Error("Selected answers do not match this question.");
  }

  const { error } = await supabase
    .from("answers")
    .upsert(
      {
        session_id: input.sessionId,
        question_id: input.questionId,
        selected: selected.length > 0 ? selected : null,
        flagged: input.flagged,
        time_spent: input.timeSpent,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "session_id,question_id" },
    )
    .select("id")
    .single();

  if (error) throw error;
}

export async function submitExamRepository(userId: string, sessionId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("exam_sessions")
    .update({ submitted_at: new Date().toISOString() })
    .eq("id", sessionId)
    .eq("user_id", userId);

  if (error) throw error;
}
