import {
  quizConfigFormSchema,
  type QuizConfigForm,
} from "../schemas/quiz-config";

export function parseQuizConfig(input: unknown) {
  return quizConfigFormSchema.safeParse(input);
}

export function toggleTopicSelection(
  topicIds: string[],
  topicId: string,
): string[] {
  return topicIds.includes(topicId)
    ? topicIds.filter((selectedId) => selectedId !== topicId)
    : [...topicIds, topicId];
}

type QuizSourceMaterial = {
  subjectId: string;
  topicId: string | null;
  status: string;
  reviewStatus?: string;
};

export function getEligibleQuizMaterials<T extends QuizSourceMaterial>(
  materials: T[],
  subjectId: string,
  topicIds: string[],
) {
  return materials.filter(
    (material) =>
      material.status === "ready" &&
      material.reviewStatus === "approved" &&
      material.subjectId === subjectId &&
      (topicIds.length === 0 ||
        (material.topicId !== null && topicIds.includes(material.topicId))),
  );
}

export function estimateQuizTime(count: number, vignettes: boolean) {
  const secondsPerQuestion = vignettes ? 105 : 65;
  const estimatedSeconds = count * secondsPerQuestion;
  const minutes = Math.ceil(estimatedSeconds / 60);
  return `${minutes} min`;
}

export function quizBrief(config: QuizConfigForm) {
  return {
    questionCount: config.count,
    estimatedTime: estimateQuizTime(config.count, config.vignettes),
    sourceLabel:
      config.sourceMode === "material-only"
        ? "Material only"
        : "Reference assisted",
  };
}
