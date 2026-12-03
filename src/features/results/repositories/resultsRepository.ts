import { createClient } from "@/server/supabase/server";

export type ReviewItem = {
  questionId: string;
  sourceDeleted: boolean;
  stem: string;
  choices: Array<{ id: string; text: string }>;
  correct: string;
  selected: string | null;
  flagged: boolean;
  explanation: string;
  distractorNotes: Record<string, string>;
  topic: string | null;
  sourceChunkIds: string[];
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

  const { data: sessionAnswers, error: answersError } = await supabase
    .from("answers")
    .select("question_id,selected,flagged")
    .eq("session_id", sessionId);

  if (answersError) throw answersError;

  const { data: questions, error: questionsError } = await supabase
    .from("questions")
    .select(
      "id,stem,choices,correct,explanation,distractor_notes,topic,source_chunk_ids,is_source_deleted",
    )
    .eq("job_id", session.job_id);

  if (questionsError) throw questionsError;

  const answerMap = new Map(
    (sessionAnswers ?? []).map((answer) => [answer.question_id, answer]),
  );

  const items: ReviewItem[] = (questions ?? []).map((question) => {
    const answer = answerMap.get(question.id);
    const sourceDeleted = question.is_source_deleted;
    return {
      questionId: question.id,
      sourceDeleted,
      stem: sourceDeleted ? "Source deleted" : question.stem,
      choices: sourceDeleted
        ? []
        : (question.choices as Array<{ id: string; text: string }>),
      correct: question.correct,
      selected: answer?.selected ?? null,
      flagged: answer?.flagged ?? false,
      explanation: sourceDeleted ? "" : question.explanation,
      distractorNotes: sourceDeleted
        ? {}
        : ((question.distractor_notes as Record<string, string>) ?? {}),
      topic: question.topic,
      sourceChunkIds: sourceDeleted
        ? []
        : (question.source_chunk_ids as string[]),
    };
  });

  const correct = items.filter((item) => item.selected === item.correct).length;
  const score =
    items.length === 0 ? 0 : Math.round((correct / items.length) * 100);

  const topicCounts = new Map<string, { correct: number; total: number }>();
  for (const item of items) {
    const topicName = item.topic ?? "Uncategorized";
    const current = topicCounts.get(topicName) ?? { correct: 0, total: 0 };
    current.total += 1;
    if (item.selected === item.correct) current.correct += 1;
    topicCounts.set(topicName, current);
  }

  const topicBreakdown = Array.from(topicCounts.entries())
    .map(([topic, counts]) => ({
      topic,
      score:
        counts.total === 0
          ? 0
          : Math.round((counts.correct / counts.total) * 100),
    }))
    .sort((a, b) => a.score - b.score);

  const missed = items.filter(
    (item) => !item.sourceDeleted && item.selected !== item.correct,
  );
  const sourceDeletedCount = items.filter((item) => item.sourceDeleted).length;
  const sourceDeletedMissedCount = items.filter(
    (item) => item.sourceDeleted && item.selected !== item.correct,
  ).length;
  const sourceChunkIds = Array.from(
    new Set(items.flatMap((item) => item.sourceChunkIds)),
  );
  const { data: sourceChunks } =
    options.includeSourcePassages !== false && sourceChunkIds.length > 0
      ? await supabase
          .from("material_chunks")
          .select("id,page,content")
          .in("id", sourceChunkIds)
      : { data: [] };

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
