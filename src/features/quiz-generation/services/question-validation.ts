import {
  generatedQuestionBatchSchema,
  type GeneratedQuestion,
} from "../schemas/question";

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

  if (!ids.includes(question.correct)) {
    return { valid: false, reason: "Correct answer is not one of the choices" };
  }

  return { valid: true, reason: null };
}
