import {
  generatedQuestionBatchSchema,
  type GeneratedQuestion,
} from "../schemas/question";
import type { QuizConfigForm } from "../schemas/quiz-config";

export function parseGeneratedQuestions(value: unknown) {
  return generatedQuestionBatchSchema.safeParse(value);
}

export function validateGeneratedQuestion(
  question: GeneratedQuestion,
  materialOnly: boolean,
  allowedSourceChunkIds?: ReadonlySet<string>,
) {
  if (materialOnly && question.referenceAssisted) {
    return {
      valid: false,
      reason: "Outside knowledge used in material-only mode",
    };
  }

  if (materialOnly && question.sourceChunkIds.length === 0) {
    return { valid: false, reason: "Question has no source citation" };
  }

  if (
    allowedSourceChunkIds &&
    question.sourceChunkIds.some(
      (chunkId) => !allowedSourceChunkIds.has(chunkId),
    )
  ) {
    return {
      valid: false,
      reason: "Question cites a source chunk outside the retrieved material",
    };
  }

  const ids = question.choices.map((choice) => choice.id);
  if (new Set(ids).size !== ids.length) {
    return { valid: false, reason: "Choice IDs must be unique" };
  }

  if (question.correct.some((id) => !ids.includes(id))) {
    return { valid: false, reason: "Correct answer is not one of the choices" };
  }

  if (
    (question.answerMode === "single" && question.correct.length !== 1) ||
    (question.answerMode === "multiple" && question.correct.length < 2)
  ) {
    return {
      valid: false,
      reason: "Correct answers do not match the question's answer mode",
    };
  }
  if (
    (question.type === "single-best-answer" &&
      question.answerMode !== "single") ||
    (question.type === "multiple-answer" &&
      question.answerMode !== "multiple") ||
    (question.type === "clinical-vignette" && question.answerMode !== "single")
  ) {
    return {
      valid: false,
      reason: "Question type does not match its answer mode",
    };
  }

  return { valid: true, reason: null };
}

export function validateGeneratedQuestionBatch(
  questions: GeneratedQuestion[],
  config: Pick<QuizConfigForm, "format" | "count">,
) {
  if (questions.length !== config.count) {
    return {
      valid: false,
      reason: `The AI returned ${questions.length} questions; ${config.count} were requested.`,
    };
  }

  const countBy = (predicate: (question: GeneratedQuestion) => boolean) =>
    questions.filter(predicate).length;
  const singleAnswerCount = countBy(
    (question) =>
      question.answerMode === "single" && question.correct.length === 1,
  );
  const multipleAnswerCount = countBy(
    (question) =>
      question.type === "multiple-answer" &&
      question.answerMode === "multiple" &&
      question.correct.length >= 2,
  );
  const vignetteCount = countBy(
    (question) => question.type === "clinical-vignette",
  );

  if (config.format === "single-best-answer") {
    if (
      singleAnswerCount !== config.count ||
      questions.some((question) => question.type !== "single-best-answer")
    ) {
      return {
        valid: false,
        reason:
          "The generated questions do not match the selected answer format.",
      };
    }
  } else if (config.format === "multiple-answer") {
    if (
      multipleAnswerCount !== config.count ||
      questions.some((question) => question.type !== "multiple-answer")
    ) {
      return {
        valid: false,
        reason:
          "The generated questions do not match the selected answer format.",
      };
    }
  } else if (config.format === "situational") {
    if (vignetteCount !== config.count || singleAnswerCount !== config.count) {
      return {
        valid: false,
        reason:
          "Every situational question must be a single-best-answer clinical vignette.",
      };
    }
  } else {
    const expectedSingle = (config.count * 2) / 5;
    const expectedMultiple = config.count / 5;
    const expectedVignettes = (config.count * 2) / 5;
    const standardSingleCount = countBy(
      (question) =>
        question.type === "single-best-answer" &&
        question.answerMode === "single" &&
        question.correct.length === 1,
    );
    if (
      standardSingleCount !== expectedSingle ||
      multipleAnswerCount !== expectedMultiple ||
      vignetteCount !== expectedVignettes ||
      questions.some(
        (question) =>
          question.type === "clinical-vignette" &&
          question.answerMode !== "single",
      ) ||
      questions.some(
        (question) =>
          question.type === "multiple-answer" &&
          question.answerMode !== "multiple",
      )
    ) {
      return {
        valid: false,
        reason:
          "The generated questions do not match the required 40/20/40 Mixed distribution.",
      };
    }
  }

  return { valid: true, reason: null };
}
