import { createClient } from "@/server/supabase/server";
import { areChoiceSetsEqual } from "@/shared/lib/answer-matching";
import { buildTopicAccuracy } from "../services/topic-accuracy";

export type ReviewItem = {
  questionId: string;
  questionNumber: number;
  sourceDeleted: boolean;
  stem: string;
  choices: Array<{ id: string; text: string }>;
  correct: string[];
  selected: string[] | null;
  answerMode: "single" | "multiple";
  flagged: boolean;
  explanation: string;
  distractorNotes: Record<string, string>;
  topic: string | null;
  sourceChunkIds: string[];
  sourceDocument: string | null;
  sourcePage: number | null;
};

export async function getResultsRepository(
  userId: string,
  sessionId: string,
  options: { includeSourcePassages?: boolean } = {},
) {
  const supabase = await createClient();
  const { data: session, error: sessionError } = await supabase
    .from("exam_sessions")
    .select("id,submitted_at,config_id,job_id")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .single();

  if (sessionError) throw sessionError;
  if (!session.submitted_at) {
    throw new Error("Results are available after the exam is submitted.");
  }

  const [answersResult, questionsResult] = await Promise.all([
    supabase
      .from("answers")
      .select("question_id,selected,flagged")
      .eq("session_id", sessionId),
    supabase
      .from("questions")
      .select(
        "id,stem,choices,correct,answer_mode,explanation,distractor_notes,topic,source_chunk_ids,source_document,source_page,is_source_deleted",
      )
      .eq("job_id", session.job_id)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
  ]);

  if (answersResult.error) throw answersResult.error;
  if (questionsResult.error) throw questionsResult.error;
  const sessionAnswers = answersResult.data;
  const questions = questionsResult.data;

  let configuredTopicName: string | null = null;
  if (
    session.config_id &&
    (questions ?? []).some((question) => !question.topic?.trim())
  ) {
    const { data: config, error: configError } = await supabase
      .from("quiz_configs")
      .select("topic_id")
      .eq("id", session.config_id)
      .maybeSingle();
    if (configError) throw configError;

    if (config?.topic_id) {
      const { data: configuredTopic, error: topicError } = await supabase
        .from("topics")
        .select("name")
        .eq("id", config.topic_id)
        .maybeSingle();
      if (topicError) throw topicError;
      configuredTopicName = configuredTopic?.name ?? null;
    }
  }

  const answerMap = new Map(
    (sessionAnswers ?? []).map((answer) => [answer.question_id, answer]),
  );

  const items: ReviewItem[] = (questions ?? []).map((question, index) => {
    const answer = answerMap.get(question.id);
    const sourceDeleted = question.is_source_deleted;
    return {
      questionId: question.id,
      questionNumber: index + 1,
      sourceDeleted,
      stem: sourceDeleted ? "Source deleted" : question.stem,
      choices: sourceDeleted
        ? []
        : (question.choices as Array<{ id: string; text: string }>),
      correct: question.correct as string[],
      selected: (answer?.selected as string[] | null | undefined) ?? null,
      answerMode: question.answer_mode,
      flagged: answer?.flagged ?? false,
      explanation: sourceDeleted ? "" : question.explanation,
      distractorNotes: sourceDeleted
        ? {}
        : ((question.distractor_notes as Record<string, string>) ?? {}),
      topic: question.topic?.trim() || configuredTopicName,
      sourceChunkIds: sourceDeleted
        ? []
        : (question.source_chunk_ids as string[]),
      sourceDocument: sourceDeleted ? null : question.source_document,
      sourcePage: sourceDeleted ? null : question.source_page,
    };
  });

  const isCorrect = (item: ReviewItem) =>
    areChoiceSetsEqual(item.selected, item.correct);
  const correct = items.filter(isCorrect).length;
  const score =
    items.length === 0 ? 0 : Math.round((correct / items.length) * 100);

  const topicBreakdown = buildTopicAccuracy(items);

  const missed = items.filter(
    (item) => !item.sourceDeleted && !isCorrect(item),
  );
  const sourceDeletedCount = items.filter((item) => item.sourceDeleted).length;
  const sourceDeletedMissedCount = items.filter(
    (item) => item.sourceDeleted && !isCorrect(item),
  ).length;
  const sourceChunkIds = Array.from(
    new Set(items.flatMap((item) => item.sourceChunkIds)),
  );
  const { data: sourceChunks, error: sourceChunksError } =
    options.includeSourcePassages !== false && sourceChunkIds.length > 0
      ? await supabase
          .from("material_chunks")
          .select("id,page,content")
          .in("id", sourceChunkIds)
      : { data: [] };

  if (sourceChunksError) throw sourceChunksError;

  return {
    session,
    score,
    correct,
    total: items.length,
    items,
    missed,
    sourceDeletedCount,
    sourceDeletedMissedCount,
    topicBreakdown,
    sourcePassages: (sourceChunks ?? []).map((chunk) => ({
      id: chunk.id,
      page: chunk.page,
      content: chunk.content,
    })),
  };
}
