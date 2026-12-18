import { cache } from "react";
import { createClient } from "@/server/supabase/server";
import { encodeCursor } from "@/shared/lib/pagination/cursor";
import type { Page } from "@/shared/lib/pagination/types";

export type SubjectWorkspaceSummary = {
  id: string;
  slug: string;
  name: string;
  isSystem: boolean;
  topicCount: number;
  quizCount: number;
  submittedAttemptCount: number;
  averageScore: number | null;
  needsReviewCount: number;
  materialCount: number;
  readyCount: number;
  lastActivity: string | null;
};

export type WorkspaceTopic = {
  id: string;
  subjectId: string;
  name: string;
  materialCount: number;
  readyCount: number;
  processingCount: number;
  quizCount: number;
  latestScore: number | null;
  latestAttemptAt: string | null;
  lastActivity: string | null;
};

export type SubjectQuiz = {
  id: string;
  topicId: string | null;
  topicName: string | null;
  topicDeleted: boolean;
  name: string | null;
  configuredQuestionCount: number;
  questionCount: number;
  attemptCount: number;
  latestScore: number | null;
  latestJobId: string | null;
  bestScore: number | null;
  lastAttemptAt: string | null;
  createdAt: string;
};

export type SubjectReviewQuestion = {
  id: string;
  topicId: string | null;
  quizId: string;
  quizName: string | null;
  jobId: string;
  stem: string;
  choices: Array<{ id: string; text: string }>;
  correct: string[];
  selected: string[] | null;
  flagged: boolean;
  explanation: string;
  sourceDocument: string | null;
  sourcePage: number | null;
  sourceDeleted: boolean;
  topic: string | null;
  lastAttemptAt: string;
};

export type SubjectReviewFilterOptions = {
  topics: Array<{ id: string | null; name: string }>;
  quizCounts: number[];
};

type SummaryRow = {
  subject_id: string;
  subject_slug: string;
  subject_name: string;
  is_system: boolean;
  topic_count: number;
  quiz_count: number;
  submitted_attempt_count: number;
  average_score: number | null;
  needs_review_count: number;
  material_count: number;
  ready_count: number;
  last_activity: string | null;
};

function mapSubjectSummary(row: SummaryRow): SubjectWorkspaceSummary {
  return {
    id: row.subject_id,
    slug: row.subject_slug,
    name: row.subject_name,
    isSystem: row.is_system,
    topicCount: row.topic_count,
    quizCount: row.quiz_count,
    submittedAttemptCount: row.submitted_attempt_count,
    averageScore: row.average_score,
    needsReviewCount: row.needs_review_count,
    materialCount: row.material_count,
    readyCount: row.ready_count,
    lastActivity: row.last_activity,
  };
}

async function getSubjectSummariesImpl(): Promise<SubjectWorkspaceSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subject_summary")
    .select(
      "subject_id,subject_slug,subject_name,is_system,topic_count,quiz_count,submitted_attempt_count,average_score,needs_review_count,material_count,ready_count,last_activity",
    )
    .order("last_activity", { ascending: false, nullsFirst: false })
    .order("subject_name");

  if (error) throw error;
  return (data ?? []).map(mapSubjectSummary);
}

export const getSubjectSummaries = cache(getSubjectSummariesImpl);

async function getSubjectWorkspaceBySlugImpl(
  slug: string,
): Promise<SubjectWorkspaceSummary | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subject_summary")
    .select(
      "subject_id,subject_slug,subject_name,is_system,topic_count,quiz_count,submitted_attempt_count,average_score,needs_review_count,material_count,ready_count,last_activity",
    )
    .eq("subject_slug", slug)
    .maybeSingle();

  if (error) throw error;
  return data ? mapSubjectSummary(data) : null;
}

export const getSubjectWorkspaceBySlug = cache(getSubjectWorkspaceBySlugImpl);

export async function getWorkspaceTopics(
  subjectId: string,
): Promise<WorkspaceTopic[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("topic_summary")
    .select(
      "topic_id,subject_id,topic_name,material_count,ready_count,processing_count,quiz_count,latest_score,latest_attempt_at,last_activity",
    )
    .eq("subject_id", subjectId)
    .order("topic_name");

  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.topic_id,
    subjectId: row.subject_id,
    name: row.topic_name,
    materialCount: row.material_count,
    readyCount: row.ready_count,
    processingCount: row.processing_count,
    quizCount: row.quiz_count,
    latestScore: row.latest_score,
    latestAttemptAt: row.latest_attempt_at,
    lastActivity: row.last_activity,
  }));
}

export async function getSubjectQuizzes(
  subjectId: string,
  params?: {
    limit?: number;
    cursor?: { createdAt: string; id: string } | null;
  },
): Promise<Page<SubjectQuiz>> {
  const supabase = await createClient();
  const limit = Math.max(1, Math.min(params?.limit ?? 20, 100));
  let query = supabase
    .from("subject_quizzes")
    .select(
      "quiz_id,topic_id,topic_name,topic_deleted,quiz_name,configured_question_count,question_count,attempt_count,latest_score,latest_job_id,best_score,last_attempt_at,created_at",
    )
    .eq("subject_id", subjectId)
    .order("created_at", { ascending: false })
    .order("quiz_id", { ascending: false });

  if (params?.cursor) {
    query = query.or(
      `created_at.lt.${params.cursor.createdAt},and(created_at.eq.${params.cursor.createdAt},quiz_id.lt.${params.cursor.id})`,
    );
  }

  const { data, error } = await query.limit(limit + 1);

  if (error) throw error;
  const fetched = data ?? [];
  const hasMore = fetched.length > limit;
  const rows = fetched.slice(0, limit);
  const last = rows.at(-1);

  const items = rows.map((row) => ({
    id: row.quiz_id,
    topicId: row.topic_id,
    topicName: row.topic_name,
    topicDeleted: row.topic_deleted,
    name: row.quiz_name,
    configuredQuestionCount: row.configured_question_count,
    questionCount: row.question_count,
    attemptCount: row.attempt_count,
    latestScore: row.latest_score,
    latestJobId: row.latest_job_id,
    bestScore: row.best_score,
    lastAttemptAt: row.last_attempt_at,
    createdAt: row.created_at,
  }));

  return {
    items,
    nextCursor:
      hasMore && last
        ? encodeCursor({ createdAt: last.created_at, id: last.quiz_id })
        : null,
  };
}

export async function getSubjectReviewQuestions(
  subjectId: string,
  params?: {
    limit?: number;
    cursor?: { lastAttemptAt: string; id: string } | null;
    topicId?: string | null;
    quizCount?: number;
    flagged?: boolean;
  },
): Promise<Page<SubjectReviewQuestion>> {
  const supabase = await createClient();
  const limit = Math.max(1, Math.min(params?.limit ?? 20, 100));
  let query = supabase
    .from("subject_review_questions")
    .select(
      "question_id,topic_id,quiz_id,quiz_name,job_id,stem,choices,correct,selected,flagged,explanation,source_document,source_page,is_source_deleted,topic_name,last_attempt_at",
    )
    .eq("subject_id", subjectId)
    .order("last_attempt_at", { ascending: false })
    .order("question_id", { ascending: false });

  if (params?.topicId !== undefined) {
    query =
      params.topicId === null
        ? query.is("topic_id", null)
        : query.eq("topic_id", params.topicId);
  }
  if (params?.quizCount) {
    const { data: quizRows, error: quizError } = await supabase
      .from("subject_quizzes")
      .select("quiz_id")
      .eq("subject_id", subjectId)
      .eq("configured_question_count", params.quizCount);

    if (quizError) throw quizError;
    const quizIds = (quizRows ?? []).map((row) => row.quiz_id);
    if (quizIds.length === 0) {
      return { items: [], nextCursor: null };
    }
    query = query.in("quiz_id", quizIds);
  }
  if (params?.flagged) {
    query = query.eq("flagged", true);
  }

  if (params?.cursor) {
    query = query.or(
      `last_attempt_at.lt.${params.cursor.lastAttemptAt},and(last_attempt_at.eq.${params.cursor.lastAttemptAt},question_id.lt.${params.cursor.id})`,
    );
  }

  const { data, error } = await query.limit(limit + 1);

  if (error) throw error;
  const fetched = data ?? [];
  const hasMore = fetched.length > limit;
  const rows = fetched.slice(0, limit);
  const last = rows.at(-1);

  const items = rows.map((row) => ({
    id: row.question_id,
    topicId: row.topic_id,
    quizId: row.quiz_id,
    quizName: row.quiz_name,
    jobId: row.job_id,
    stem: row.stem,
    choices: (row.choices ?? []) as Array<{ id: string; text: string }>,
    correct: row.correct,
    selected: row.selected,
    flagged: row.flagged,
    explanation: row.explanation,
    sourceDocument: row.source_document,
    sourcePage: row.source_page,
    sourceDeleted: row.is_source_deleted,
    topic: row.topic_name,
    lastAttemptAt: row.last_attempt_at,
  }));

  return {
    items,
    nextCursor:
      hasMore && last
        ? encodeCursor({
            lastAttemptAt: last.last_attempt_at,
            id: last.question_id,
          })
        : null,
  };
}

export async function getSubjectReviewFilterOptions(
  subjectId: string,
): Promise<SubjectReviewFilterOptions> {
  const supabase = await createClient();
  const pageSize = 1000;
  const rows: Array<{
    question_id: string;
    topic_id: string | null;
    topic_name: string | null;
    quiz_id: string;
  }> = [];

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("subject_review_questions")
      .select("question_id,topic_id,topic_name,quiz_id")
      .eq("subject_id", subjectId)
      .order("topic_id")
      .order("quiz_id")
      .order("question_id")
      .range(offset, offset + pageSize - 1);

    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < pageSize) break;
  }

  const topics = new Map<string | null, string>();
  const reviewQuizIds = new Set<string>();
  for (const row of rows) {
    topics.set(row.topic_id, row.topic_name?.trim() || "No topic");
    reviewQuizIds.add(row.quiz_id);
  }

  const quizCounts = new Set<number>();
  if (reviewQuizIds.size > 0) {
    const { data: quizRows, error: quizError } = await supabase
      .from("subject_quizzes")
      .select("quiz_id,configured_question_count")
      .eq("subject_id", subjectId);

    if (quizError) throw quizError;
    for (const row of quizRows ?? []) {
      if (reviewQuizIds.has(row.quiz_id)) {
        quizCounts.add(row.configured_question_count);
      }
    }
  }

  return {
    topics: [...topics.entries()].map(([id, name]) => ({ id, name })),
    quizCounts: [...quizCounts].sort((a, b) => a - b),
  };
}
