import { describe, expect, it } from "vitest";
import { buildTopicAccuracy } from "../services/topic-accuracy";

describe("topic accuracy", () => {
  it("groups questions with counts and sorts the weakest topics first", () => {
    expect(
      buildTopicAccuracy([
        { topic: "Renal filtration", selected: ["A"], correct: ["A"] },
        { topic: "Renal filtration", selected: ["B"], correct: ["A"] },
        { topic: "Cardiac cycle", selected: null, correct: ["C"] },
        { topic: null, selected: ["D"], correct: ["D"] },
        {
          topic: "Hematopoiesis",
          selected: ["A", "B"],
          correct: ["B", "A"],
        },
        {
          topic: "Hematopoiesis",
          selected: ["A"],
          correct: ["A", "B"],
        },
      ]),
    ).toEqual([
      {
        topic: "Cardiac cycle",
        correct: 0,
        total: 1,
        missed: 1,
        score: 0,
      },
      {
        topic: "Hematopoiesis",
        correct: 1,
        total: 2,
        missed: 1,
        score: 50,
      },
      {
        topic: "Renal filtration",
        correct: 1,
        total: 2,
        missed: 1,
        score: 50,
      },
      {
        topic: "Uncategorized",
        correct: 1,
        total: 1,
        missed: 0,
        score: 100,
      },
    ]);
  });
});
