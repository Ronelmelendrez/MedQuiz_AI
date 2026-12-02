import { describe, expect, it } from "vitest";
import {
  parseGeneratedQuestions,
  validateGeneratedQuestion,
} from "../services/question-validation";

describe("question generation validation", () => {
  it("accepts a grounded question batch", () => {
    const result = parseGeneratedQuestions({
      questions: [
        {
          type: "mechanism",
          stem: "Which mechanism best explains the observed cardiac response?",
          choices: [
            { id: "A", text: "Alpha blockade" },
            { id: "B", text: "Beta stimulation" },
            { id: "C", text: "Calcium inhibition" },
            { id: "D", text: "Sodium influx" },
          ],
          correct: "B",
          explanation:
            "The source passage supports beta stimulation as the best explanation.",
          distractorNotes: {
            A: "Alpha blockade is not supported.",
            C: "Calcium inhibition does not fit.",
            D: "Sodium influx is unrelated.",
          },
          sourceChunkIds: ["6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e"],
        },
      ],
    });

    expect(result.success).toBe(true);
  });

  it("rejects outside knowledge in material-only mode", () => {
    const result = validateGeneratedQuestion(
      {
        type: "disease",
        stem: "Which condition is most likely based on the provided clinical findings?",
        choices: [
          { id: "A", text: "Anemia" },
          { id: "B", text: "Pneumonia" },
          { id: "C", text: "Migraine" },
          { id: "D", text: "Glaucoma" },
        ],
        correct: "B",
        explanation:
          "The source passage supports pneumonia as the best answer.",
        distractorNotes: {},
        sourceChunkIds: ["6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e"],
        referenceAssisted: true,
      },
      true,
      new Set(["6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e"]),
    );

    expect(result.valid).toBe(false);
  });
});
