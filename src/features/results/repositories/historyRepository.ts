import { createClient } from "@/server/supabase/server";
import { encodeCursor } from "@/shared/lib/pagination/cursor";
import type { Page } from "@/shared/lib/pagination/types";
import { scoreHistorySession } from "../services/history";

const QUERY_PAGE_SIZE = 1000;

export type QuizHistoryItem = {
  id: string;
  configId: string;
  jobId: string | null;
  title: string;
  subject: string;
  topic: string;
  difficulty: string;
  startedAt: string;
  submittedAt: string | null;
  questionCount: number;
  availableQuestionCount: number;
  sourceDeletedCount: number;
  answeredCount: number;
  correctCount: number;
  score: number | null;
  stage: string | null;
};

export type QuizHistoryFilters = {
  subjectId?: string;
  topicId?: string;
  status?: "completed" | "in_progress";
};

async function getQuestions(
  supabase: Awaited<ReturnType<typeof createClient>>,
  jobIds: string[],
) {
  const rows: Array<{
    id: string;
    job_id: string;
    correct: string[];
    is_source_deleted: boolean;
  }> = [];
  for (let offset = 0; ; offset += QUERY_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("questions")
      .select("id,job_id,correct,is_source_deleted")
      .in("job_id", jobIds)
      .eq("validation_status", "auto-validated")
      .range(offset, offset + QUERY_PAGE_SIZE - 1);

    if (error) throw error;

    rows.push(...(data ?? []));
    if ((data ?? []).length < QUERY_PAGE_SIZE) break;
  }
  return rows;
}

async function getAnswers(
  supabase: Awaited<ReturnType<typeof createClient>>,
  sessionIds: string[],
) {
  const rows: Array<{
    session_id: string;
    question_id: string;
    selected: string[] | null;
  }> = [];
  for (let offset = 0; ; offset += QUERY_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("answers")
      .select("session_id,question_id,selected")
      .in("session_id", sessionIds)
      .range(offset, offset + QUERY_PAGE_SIZE - 1);

    if (error) throw error;

    rows.push(...(data ?? []));
    if ((data ?? []).length < QUERY_PAGE_SIZE) break;
  }
  return rows;
}

export async function getQuizHistoryRepository(
  userId: string,
  params?: {
    limit?: number;
    cursor?: string;
    decodedCursor?: { startedAt: string; id: string } | null;
    filters?: QuizHistoryFilters;
  },
): Promise<Page<QuizHistoryItem>> {
  const supabase = await createClient();
  const limit = Math.max(1, Math.min(params?.limit ?? 20, 100));
  let sessionQuery = supabase
    .from("exam_sessions")
    .select(
      "id,config_id,job_id,started_at,submitted_at,quiz_configs!inner(subject_id,topic_id)",
    )
    .eq("user_id", userId)
    .order("started_at", { ascending: false })
    .order("id", { ascending: false });

  if (params?.filters?.subjectId) {
    sessionQuery = sessionQuery.eq(
      "quiz_configs.subject_id",
      params.filters.subjectId,
    );
  }
  if (params?.filters?.topicId) {
    sessionQuery = sessionQuery.eq(
      "quiz_configs.topic_id",
      params.filters.topicId,
    );
  }
  if (params?.filters?.status === "completed") {
    sessionQuery = sessionQuery.not("submitted_at", "is", null);
  } else if (params?.filters?.status === "in_progress") {
    sessionQuery = sessionQuery.is("submitted_at", null);
  }

  if (params?.decodedCursor) {
    sessionQuery = sessionQuery.or(
      `started_at.lt.${params.decodedCursor.startedAt},and(started_at.eq.${params.decodedCursor.startedAt},id.lt.${params.decodedCursor.id})`,
    );
  }

  const { data: fetchedSessions, error: sessionsError } =
    await sessionQuery.limit(limit + 1);

  if (sessionsError) throw sessionsError;
  if (!fetchedSessions?.length) {
    return { items: [], nextCursor: null };
  }

  const hasMore = fetchedSessions.length > limit;
  const sessions = fetchedSessions.slice(0, limit);
  const lastSession = sessions.at(-1);
  const nextCursor =
    hasMore && lastSession
      ? encodeCursor({
          startedAt: lastSession.started_at,
          id: lastSession.id,
        })
      : null;

  const configIds = [...new Set(sessions.map((session) => session.config_id))];
  const jobIds = [
    ...new Set(
      sessions.flatMap((session) => (session.job_id ? [session.job_id] : [])),
    ),
  ];

  const { data: configs, error: configsError } = await supabase
    .from("quiz_configs")
    .select("id,name,subject_id,topic_id,topic_deleted,count,difficulty")
    .eq("user_id", userId)
    .in("id", configIds);

  if (configsError) throw configsError;

  const configRows = configs ?? [];
  const subjectIds = [
    ...new Set(configRows.map((config) => config.subject_id)),
  ];
  const topicIds = [
    ...new Set(
      configRows.flatMap((config) =>
        config.topic_id ? [config.topic_id] : [],
      ),
    ),
  ];

  const [subjectResult, topicResult, jobResult, questions, answers] =
    await Promise.all([
      subjectIds.length > 0
        ? supabase.from("subjects").select("id,name").in("id", subjectIds)
        : Promise.resolve({ data: [], error: null }),
      topicIds.length > 0
        ? supabase
            .from("topics")
            .select("id,name")
            .eq("user_id", userId)
            .in("id", topicIds)
        : Promise.resolve({ data: [], error: null }),
      jobIds.length > 0
        ? supabase
            .from("generation_jobs")
            .select("id,stage")
            .eq("user_id", userId)
            .in("id", jobIds)
        : Promise.resolve({ data: [], error: null }),
      jobIds.length > 0 ? getQuestions(supabase, jobIds) : Promise.resolve([]),
      getAnswers(
        supabase,
        sessions.map((session) => session.id),
      ),
    ]);

  if (subjectResult.error) throw subjectResult.error;
  if (topicResult.error) throw topicResult.error;
  if (jobResult.error) throw jobResult.error;

  const configById = new Map(configRows.map((config) => [config.id, config]));
  const subjectById = new Map(
    (subjectResult.data ?? []).map((subject) => [subject.id, subject.name]),
  );
  const topicById = new Map(
    (topicResult.data ?? []).map((topic) => [topic.id, topic.name]),
  );
  const stageByJobId = new Map(
    (jobResult.data ?? []).map((job) => [job.id, job.stage]),
  );
  const questionsByJobId = new Map<
    string,
    Array<{ id: string; correct: string[]; isSourceDeleted: boolean }>
  >();

  for (const question of questions) {
    const jobQuestions = questionsByJobId.get(question.job_id) ?? [];
    jobQuestions.push({
      id: question.id,
      correct: question.correct,
      isSourceDeleted: question.is_source_deleted,
    });
    questionsByJobId.set(question.job_id, jobQuestions);
  }

  const answersBySessionId = new Map<string, Map<string, string[] | null>>();
  for (const answer of answers) {
    const sessionAnswers =
      answersBySessionId.get(answer.session_id) ?? new Map();
    sessionAnswers.set(answer.question_id, answer.selected);
    answersBySessionId.set(answer.session_id, sessionAnswers);
  }

  const items = sessions.map((session) => {
    const config = configById.get(session.config_id);
    if (!config) {
      throw new Error(`Quiz configuration ${session.config_id} was not found.`);
    }

    const jobQuestions = session.job_id
      ? (questionsByJobId.get(session.job_id) ?? [])
      : [];
    const sessionAnswers = answersBySessionId.get(session.id) ?? new Map();
    const activeQuestions = jobQuestions.filter(
      (question) => !question.isSourceDeleted,
    );
    const progress = scoreHistorySession(
      session.submitted_at ? jobQuestions : activeQuestions,
      sessionAnswers,
      session.submitted_at !== null,
    );

    return {
      id: session.id,
      configId: config.id,
      jobId: session.job_id,
      title: config.name || `${config.count}-question quiz`,
      subject: subjectById.get(config.subject_id) ?? "Subject",
      topic: config.topic_deleted
        ? "Topic deleted"
        : config.topic_id
          ? (topicById.get(config.topic_id) ?? "Topic")
          : "All topics",
      difficulty: config.difficulty,
      startedAt: session.started_at,
      submittedAt: session.submitted_at,
      ...progress,
      availableQuestionCount: activeQuestions.length,
      sourceDeletedCount: jobQuestions.filter(
        (question) => question.isSourceDeleted,
      ).length,
      stage: session.job_id ? (stageByJobId.get(session.job_id) ?? null) : null,
    };
  });

  return { items, nextCursor };
}
