import { describe, expect, it } from "vitest";
import {
  parseGeneratedQuestions,
  validateGeneratedQuestion,
  validateGeneratedQuestionBatch,
} from "../services/question-validation";

const chunkId = "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e";

describe("question generation validation", () => {
  it("accepts a grounded question batch", () => {
    const result = parseGeneratedQuestions({
      questions: [
        {
          type: "multiple-answer",
          answerMode: "single",
          stem: "Which mechanism best explains the observed cardiac response?",
          choices: [
            { id: "A", text: "Alpha blockade" },
            { id: "B", text: "Beta stimulation" },
            { id: "C", text: "Calcium inhibition" },
            { id: "D", text: "Sodium influx" },
          ],
          correct: ["B"],
          explanation:
            "The source passage supports beta stimulation as the best explanation.",
          distractorNotes: {
            A: "Alpha blockade is not supported.",
            C: "Calcium inhibition does not fit.",
            D: "Sodium influx is unrelated.",
          },
          sourceChunkIds: [chunkId],
        },
      ],
    });

    expect(result.success).toBe(true);
  });

  it("rejects outside knowledge in material-only mode", () => {
    const result = validateGeneratedQuestion(
      {
        type: "disease",
        answerMode: "single",
        stem: "Which condition is most likely based on the provided clinical findings?",
        choices: [
          { id: "A", text: "Anemia" },
          { id: "B", text: "Pneumonia" },
          { id: "C", text: "Migraine" },
          { id: "D", text: "Glaucoma" },
        ],
        correct: ["B"],
        explanation:
          "The source passage supports pneumonia as the best answer.",
        distractorNotes: {},
        sourceChunkIds: ["6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e"],
        referenceAssisted: true,
      },
      true,
      new Set([chunkId]),
    );

    expect(result.valid).toBe(false);
  });

  it("accepts multi-select answers only when multiple correct choices are supplied", () => {
    const result = validateGeneratedQuestion(
      {
        type: "mechanism",
        answerMode: "multiple",
        stem: "Which findings are supported by the supplied source?",
        choices: [
          { id: "A", text: "Finding one" },
          { id: "B", text: "Finding two" },
          { id: "C", text: "Finding three" },
          { id: "D", text: "Finding four" },
        ],
        correct: ["A", "B"],
        explanation:
          "The source supports both findings as part of the described process.",
        distractorNotes: {},
        sourceChunkIds: [chunkId],
        referenceAssisted: false,
      },
      true,
      new Set([chunkId]),
    );

    expect(result.valid).toBe(true);
  });

  it("enforces the exact 40/20/40 Mixed distribution", () => {
    const questions = [
      ...Array.from({ length: 4 }, () =>
        createQuestion("single-best-answer", "single", ["A"]),
      ),
      ...Array.from({ length: 2 }, () =>
        createQuestion("multiple-answer", "multiple", ["A", "B"]),
      ),
      ...Array.from({ length: 4 }, () =>
        createQuestion("clinical-vignette", "single", ["A"]),
      ),
    ];

    expect(
      validateGeneratedQuestionBatch(questions, {
        format: "mixed",
        count: 10,
      }).valid,
    ).toBe(true);
    expect(
      validateGeneratedQuestionBatch(questions.slice(1), {
        format: "mixed",
        count: 10,
      }).valid,
    ).toBe(false);
  });
});

function createQuestion(
  type: "single-best-answer" | "multiple-answer" | "clinical-vignette",
  answerMode: "single" | "multiple",
  correct: string[],
) {
  return {
    type,
    answerMode,
    stem: "Which finding is supported by the supplied source material?",
    choices: [
      { id: "A" as const, text: "Finding one" },
      { id: "B" as const, text: "Finding two" },
      { id: "C" as const, text: "Finding three" },
      { id: "D" as const, text: "Finding four" },
    ],
    correct: correct as ("A" | "B" | "C" | "D")[],
    explanation: "The supplied source supports this answer.",
    distractorNotes: {},
    sourceChunkIds: [chunkId],
    referenceAssisted: false,
  };
}
