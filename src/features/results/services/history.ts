import { areChoiceSetsEqual } from "@/shared/lib/answer-matching";

type ScorableQuestion = {
  id: string;
  correct: string[];
};

export function scoreHistorySession(
  questions: ScorableQuestion[],
  answers: Map<string, string[] | null>,
  submitted: boolean,
) {
  const correctCount = questions.filter((question) =>
    areChoiceSetsEqual(answers.get(question.id) ?? null, question.correct),
  ).length;
  const answeredCount = questions.filter(
    (question) => (answers.get(question.id)?.length ?? 0) > 0,
  ).length;

  return {
    questionCount: questions.length,
    answeredCount,
    correctCount,
    score:
      submitted && questions.length > 0
        ? Math.round((correctCount / questions.length) * 100)
        : null,
  };
}
