import { describe, expect, it } from "vitest";
import { scoreHistorySession } from "../services/history";

describe("quiz history scoring", () => {
  it("counts unanswered questions as incorrect in completed sessions", () => {
    const result = scoreHistorySession(
      [
        { id: "q1", correct: ["A"] },
        { id: "q2", correct: ["B"] },
      ],
      new Map([
        ["q1", ["A"]],
        ["q2", null],
      ]),
      true,
    );

    expect(result).toEqual({
      questionCount: 2,
      answeredCount: 1,
      correctCount: 1,
      score: 50,
    });
  });

  it("does not display a score for an in-progress session", () => {
    const result = scoreHistorySession(
      [{ id: "q1", correct: ["A"] }],
      new Map([["q1", ["A"]]]),
      false,
    );

    expect(result.score).toBeNull();
    expect(result.answeredCount).toBe(1);
  });
});
