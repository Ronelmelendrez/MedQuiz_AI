import {
  quizConfigFormSchema,
  type QuizConfigForm,
} from "../schemas/quiz-config";

export function parseQuizConfig(input: unknown) {
  return quizConfigFormSchema.safeParse(input);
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
