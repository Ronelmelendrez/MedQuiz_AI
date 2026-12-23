import { cache } from "react";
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

async function getResultsRepositoryImpl(
  userId: string,
  sessionId: string,
  includeSourcePassages: boolean,
) {
  const supabase = await createClient();
  const { data: session, error: sessionError } = await supabase
    .from("exam_sessions")
    .select("id,started_at,submitted_at,config_id,job_id")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .single();

  if (sessionError) throw sessionError;
  if (!session.submitted_at) {
    throw new Error("Results are available after the exam is submitted.");
  }

  const [answersResult, questionsResult, configResult] = await Promise.all([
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
    session.config_id
      ? supabase
          .from("quiz_configs")
          .select("name,count,subject_id,topic_id,topic_deleted")
          .eq("id", session.config_id)
          .eq("user_id", userId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (answersResult.error) throw answersResult.error;
  if (questionsResult.error) throw questionsResult.error;
  if (configResult.error) throw configResult.error;
  const sessionAnswers = answersResult.data;
  const questions = questionsResult.data;
  const config = configResult.data;
  let attemptTitle = config?.name?.trim() ?? "";
  if (!attemptTitle && config?.subject_id) {
    const { data: subject, error: subjectError } = await supabase
      .from("subjects")
      .select("name")
      .eq("id", config.subject_id)
      .maybeSingle();
    if (subjectError) throw subjectError;
    attemptTitle = subject?.name ? `${subject.name} quiz` : "";
  }
  if (!attemptTitle) {
    attemptTitle = `${config?.count ?? questions.length}-question quiz`;
  }
  const attemptDate = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(session.started_at ?? session.submitted_at));

  let configuredTopicName: string | null = config?.topic_deleted
    ? "Topic deleted"
    : null;
  if (
    session.config_id &&
    config?.topic_id &&
    (questions ?? []).some((question) => !question.topic?.trim())
  ) {
    const { data: configuredTopic, error: topicError } = await supabase
      .from("topics")
      .select("name")
      .eq("id", config.topic_id)
      .maybeSingle();
    if (topicError) throw topicError;
    configuredTopicName = configuredTopic?.name ?? null;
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
      topic: config?.topic_deleted
        ? "Topic deleted"
        : question.topic?.trim() || configuredTopicName,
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
    includeSourcePassages && sourceChunkIds.length > 0
      ? await supabase
          .from("material_chunks")
          .select("id,page,content,material_id,section_id,material_page_id")
          .in("id", sourceChunkIds)
      : { data: [] };

  if (sourceChunksError) throw sourceChunksError;

  const sourceMaterialIds = [
    ...new Set((sourceChunks ?? []).map((chunk) => chunk.material_id)),
  ];
  const sourcePageIds = [
    ...new Set(
      (sourceChunks ?? [])
        .map((chunk) => chunk.material_page_id)
        .filter((id): id is string => id !== null),
    ),
  ];
  const [outlinesResult, pagesResult, materialsResult] = await Promise.all([
    sourceMaterialIds.length > 0
      ? supabase
          .from("material_outlines")
          .select("material_id,items")
          .in("material_id", sourceMaterialIds)
      : Promise.resolve({ data: [], error: null }),
    sourcePageIds.length > 0
      ? supabase
          .from("material_pages")
          .select("id,source_index")
          .in("id", sourcePageIds)
      : Promise.resolve({ data: [], error: null }),
    sourceMaterialIds.length > 0
      ? supabase
          .from("materials")
          .select("id,source_type")
          .in("id", sourceMaterialIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (outlinesResult.error) throw outlinesResult.error;
  if (pagesResult.error) throw pagesResult.error;
  if (materialsResult.error) throw materialsResult.error;

  const sectionTitles = new Map<string, string>();
  for (const outline of outlinesResult.data ?? []) {
    if (!Array.isArray(outline.items)) continue;
    for (const item of outline.items) {
      if (
        item &&
        typeof item === "object" &&
        "id" in item &&
        typeof item.id === "string" &&
        "title" in item &&
        typeof item.title === "string"
      ) {
        sectionTitles.set(item.id, item.title);
      }
    }
  }
  const sourceIndexes = new Map(
    (pagesResult.data ?? []).map((page) => [page.id, page.source_index]),
  );
  const textMaterialIds = new Set(
    (materialsResult.data ?? [])
      .filter((material) => material.source_type === "text")
      .map((material) => material.id),
  );

  return {
    session,
    attemptLabel: `${attemptTitle}, ${attemptDate}`,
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
      section:
        (chunk.section_id ? sectionTitles.get(chunk.section_id) : null) ??
        (textMaterialIds.has(chunk.material_id) &&
        chunk.material_page_id !== null
          ? `Section ${sourceIndexes.get(chunk.material_page_id) ?? "unknown"}`
          : null),
    })),
  };
}

const getCachedResultsRepository = cache(getResultsRepositoryImpl);

export function getResultsRepository(
  userId: string,
  sessionId: string,
  options: { includeSourcePassages?: boolean } = {},
) {
  return getCachedResultsRepository(
    userId,
    sessionId,
    options.includeSourcePassages !== false,
  );
}
