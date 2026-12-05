import { describe, expect, it } from "vitest";
import {
  estimateQuizTime,
  parseQuizConfig,
  quizBrief,
} from "../services/quiz-config";

describe("quiz configuration service", () => {
  it("accepts a complete valid configuration", () => {
    const result = parseQuizConfig({
      name: "Cardiology review",
      subjectId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
      topicId: null,
      difficulty: "intermediate",
      cognitiveLevel: "application",
      format: "single-best-answer",
      count: 20,
      sourceMode: "material-only",
      vignettes: true,
      explanations: true,
      sourceSections: [],
    });

    expect(result.success).toBe(true);
  });

  it("accepts the situational clinical-vignette format", () => {
    const result = parseQuizConfig({
      name: "Histology scenarios",
      subjectId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
      topicId: null,
      difficulty: "intermediate",
      cognitiveLevel: "application",
      format: "situational",
      count: 10,
      sourceMode: "material-only",
      vignettes: true,
      explanations: true,
      sourceSections: [],
    });

    expect(result.success).toBe(true);
  });

  it("rejects unsupported question counts", () => {
    const result = parseQuizConfig({
      subjectId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
      topicId: null,
      difficulty: "intermediate",
      cognitiveLevel: "application",
      format: "single-best-answer",
      count: 25,
      sourceMode: "material-only",
      vignettes: false,
      explanations: true,
      sourceSections: [],
    });

    expect(result.success).toBe(false);
  });

  it("rejects a page range whose end precedes its start", () => {
    const result = parseQuizConfig({
      subjectId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
      topicId: null,
      difficulty: "intermediate",
      cognitiveLevel: "application",
      format: "single-best-answer",
      count: 20,
      sourceMode: "material-only",
      vignettes: false,
      explanations: true,
      sourceSections: [
        {
          materialId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
          title: "Entire document",
          scope: "document",
          sectionIndex: null,
          pageRangeStart: 5,
          pageRangeEnd: 3,
        },
      ],
    });

    expect(result.success).toBe(false);
  });

  it("calculates a live quiz brief", () => {
    const config = {
      name: "",
      subjectId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
      topicId: null,
      difficulty: "intermediate" as const,
      cognitiveLevel: "application" as const,
      format: "single-best-answer" as const,
      count: 20,
      sourceMode: "material-only" as const,
      vignettes: true,
      explanations: true,
      sourceSections: [],
    };

    expect(estimateQuizTime(20, true)).toBe("35 min");
    expect(quizBrief(config).sourceLabel).toBe("Material only");
  });
});
