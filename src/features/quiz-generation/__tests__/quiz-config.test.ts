import { describe, expect, it } from "vitest";
import {
  estimateQuizTime,
  getEligibleQuizMaterials,
  parseQuizConfig,
  quizBrief,
  toggleTopicSelection,
} from "../services/quiz-config";

describe("quiz configuration service", () => {
  it("supports multiple topics and keeps an empty selection as all topics", () => {
    const topicIds = toggleTopicSelection([], "topic-one");
    const multipleTopics = toggleTopicSelection(topicIds, "topic-two");

    expect(multipleTopics).toEqual(["topic-one", "topic-two"]);
    expect(toggleTopicSelection(multipleTopics, "topic-one")).toEqual([
      "topic-two",
    ]);
    expect(toggleTopicSelection(["topic-one"], "topic-one")).toEqual([]);
  });

  it("uses approved materials from every selected topic and all topics when none are selected", () => {
    const materials = [
      {
        id: "one",
        subjectId: "subject",
        topicId: "topic-one",
        status: "ready",
        reviewStatus: "approved",
      },
      {
        id: "two",
        subjectId: "subject",
        topicId: "topic-two",
        status: "ready",
        reviewStatus: "approved",
      },
      {
        id: "pending-review",
        subjectId: "subject",
        topicId: "topic-one",
        status: "ready",
        reviewStatus: "pending",
      },
      {
        id: "other-subject",
        subjectId: "another-subject",
        topicId: "topic-one",
        status: "ready",
        reviewStatus: "approved",
      },
      {
        id: "no-topic",
        subjectId: "subject",
        topicId: null,
        status: "ready",
        reviewStatus: "approved",
      },
    ];

    expect(
      getEligibleQuizMaterials(materials, "subject", [
        "topic-one",
        "topic-two",
      ]).map((material) => material.id),
    ).toEqual(["one", "two"]);
    expect(
      getEligibleQuizMaterials(materials, "subject", []).map(
        (material) => material.id,
      ),
    ).toEqual(["one", "two", "no-topic"]);
  });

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
